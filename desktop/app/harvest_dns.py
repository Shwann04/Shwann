"""Public destination checks, including transparent fake-IP DNS on Windows.

The only bootstrap endpoint is a fixed, TLS-authenticated resolver. Every
website socket still uses a checked numeric public address, never a proxy alias.
"""
import http.client
import ipaddress
import json
import re
import socket
import ssl
import threading
import time
from urllib.parse import urlencode

FAKE = ipaddress.ip_network("198.18.0.0/15")
RESOLVER = "cloudflare-dns.com"
CACHE_SECONDS = 60
_cache = {}
_lock = threading.Lock()
_LABEL = re.compile(r"[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?")
_LOCAL = (".localhost", ".local", ".internal", ".lan", ".home", ".corp",
          ".arpa", ".onion", ".test", ".invalid", ".example", ".localdomain")
_RESTRICTED = (ipaddress.ip_network("64:ff9b::/96"), ipaddress.ip_network("64:ff9b:1::/48"),
               ipaddress.ip_network("2001::/23"), ipaddress.ip_network("2002::/16"),
               ipaddress.ip_network("3fff::/20"), ipaddress.ip_network("5f00::/16"))


class Blocked(ValueError):
    pass


class Retry(Exception):
    def __init__(self, message, delay=0):
        super().__init__(message)
        self.delay = delay


def check(ok, msg):
    if not ok:
        raise Blocked(msg)


def _ip(value):
    try:
        obj = ipaddress.ip_address(value)
    except ValueError:
        raise Blocked("收到无效的网络地址")
    return getattr(obj, "ipv4_mapped", None) or obj


def _public(addr):
    permitted = (addr.is_global and not addr.is_multicast and not addr.is_reserved
                 and not addr.is_link_local and not addr.is_loopback and not addr.is_unspecified
                 and str(addr) != "168.63.129.16")
    if addr.version == 6:
        permitted = permitted and not any(addr in subnet for subnet in _RESTRICTED)
    check(permitted, "禁止访问本机、内网或保留地址")
    return addr


def _domain(host):
    name = host.lower().rstrip(".")
    parts = name.split(".")
    check(1 < len(parts) and len(name) <= 253 and all(_LABEL.fullmatch(x) for x in parts)
          and not name.endswith(_LOCAL) and not re.fullmatch(r"(?:0x[0-9a-f]+|[0-9]+)", parts[-1])
          and len(parts[-1]) > 1, "请使用公开域名，不能使用本地名称、数字别名或保留域")
    return name


def _system(host, port):
    ips = list(dict.fromkeys(_ip(i[4][0]) for i in socket.getaddrinfo(host, port, type=socket.SOCK_STREAM)))
    if not ips:
        raise Retry("系统没有返回地址，请检查网络")
    return sorted(ips, key=lambda ip: ip.version)


def _query(host, kind, deadline):
    # Bootstrap only this fixed provider through system routing. Never follow
    # Location, inherit proxy credentials, accept a custom endpoint or skip TLS.
    timeout = deadline - time.monotonic()
    if timeout <= 0:
        raise Retry("加密域名解析超时，请稍后重试")
    destinations = _system(RESOLVER, 443)
    for addr in destinations:
        if addr not in FAKE:
            _public(addr)
    client = http.client.HTTPSConnection(RESOLVER, timeout=timeout, context=ssl.create_default_context())
    client._create_connection = lambda _, *a, **kw: socket.create_connection(
        (str(destinations[0]), 443), *a, **kw)
    try:
        path = "/dns-query?" + urlencode({"name":host, "type":kind})
        client.request("GET", path, headers={"Accept":"application/dns-json","Connection":"close"})
        response = client.getresponse()
        if response.status != 200 or response.headers.get_content_type() not in ("application/dns-json","application/json"):
            raise Retry("加密域名解析服务暂不可用，请稍后重试")
        raw = response.read(65537)
        check(len(raw) <= 65536, "域名解析响应异常")
        return json.loads(raw)
    except ssl.SSLError:
        raise Blocked("加密解析证书校验失败，请检查网络与系统时间")
    except (OSError, http.client.HTTPException, json.JSONDecodeError, UnicodeError):
        raise Retry("无法连接加密域名解析服务，请检查网络后重试")
    finally:
        client.close()


def _parse(data, host, kind):
    invalid = "无法核实公开地址，已取消连接"
    qtype = {"A":1,"AAAA":28}[kind]
    check(isinstance(data,dict), invalid)
    if data.get("Status") == 3:
        raise Blocked("公开域名不存在，请检查拼写")
    if data.get("Status") != 0 or data.get("TC") or data.get("CD"):
        raise Retry("公开域名解析暂时失败，请稍后重试")
    questions = data.get("Question")
    check(isinstance(questions,list) and len(questions)==1 and isinstance(questions[0],dict)
          and str(questions[0].get("name")).lower().rstrip(".")==host
          and questions[0].get("type")==qtype, invalid)
    answers = data.get("Answer",[])
    check(isinstance(answers,list) and len(answers)<=128, invalid)
    aliases, records = {}, []
    ttl = CACHE_SECONDS
    for row in answers:
        check(isinstance(row, dict) and isinstance(row.get("data"), str), invalid)
        label = str(row.get("name","")).lower().rstrip(".")
        lifetime = row.get("TTL",0)
        check(type(lifetime) is int and lifetime>=0, invalid)
        ttl = min(ttl,lifetime)
        if row.get("type")==5:
            check(label not in aliases, invalid)
            aliases[label]=_domain(row["data"])
        elif row.get("type") in (1,28):
            check(row["type"]==qtype,invalid)
            address=_public(_ip(row["data"]))
            check(address.version==(4 if kind=="A" else 6),invalid)
            records.append((label,address))
    canonical=host
    visited=set()
    while canonical in aliases:
        check(canonical not in visited and len(visited)<12, invalid)
        visited.add(canonical)
        canonical=aliases[canonical]
    check(all(label==canonical for label,_ in records),invalid)
    return [ip for _,ip in records],ttl


def clear_dns():
    with _lock:
        _cache.clear()


def _verified_dns(host, timeout):
    start = time.monotonic()
    with _lock:
        cached = _cache.get(host)
        if cached and start<cached[0]:
            return cached[1]
    verified=[]
    ttl=CACHE_SECONDS
    for kind in ("A","AAAA"):
        data=_query(host,kind,start+min(10,timeout))
        answers,lifetime=_parse(data,host,kind)
        verified.extend(answers)
        ttl=min(ttl,lifetime)
    check(verified,"没有可访问的公开地址，请检查域名")
    if ttl:
        with _lock:
            if len(_cache)>=256:
                _cache.pop(next(iter(_cache)))
            _cache[host]=(start+ttl,tuple(verified))
    return tuple(verified)


def endpoints(host, port, timeout=10):
    host=host.lower().rstrip(".")
    try:
        literal=ipaddress.ip_address(host)
    except ValueError:
        host=_domain(host)
    else:
        return [str(_public(_ip(str(literal))))]
    addresses=_system(host,port)
    if all(a in FAKE for a in addresses):
        addresses=_verified_dns(host,timeout)
    # Reject a mix of public and forbidden answers, even if the first is safe.
    return list(dict.fromkeys(str(_public(a)) for a in addresses))


def resolve(host, port):
    return endpoints(host,port)[0]

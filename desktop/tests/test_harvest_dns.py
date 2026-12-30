"""Offline checks for destination validation. No requests leave this process."""
import ipaddress
from pathlib import Path
import sys
import time
import unittest
from unittest.mock import patch

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'app'))
import harvest_dns as dns
import harvest_net as net

HOST='www.sample.org'
V4='93.184.216.34'
V6='2606:4700:4700::1111'
FAKE=ipaddress.ip_address('198.19.86.28')

def answer(host,kind,deadline,ttl=60):
    v=1 if kind=='A' else 28
    return dict(Status=0,Question=[dict(name=host+'.',type=v)],
                Answer=[dict(name=host,type=5,data='edge.sample.org.',TTL=ttl),
                        dict(name='edge.sample.org',type=v,data=V4 if v==1 else V6,TTL=ttl)])

class Cases(unittest.TestCase):
    def setUp(self):
        dns.clear_dns()
        self.addCleanup(dns.clear_dns)

    def test_public_direct(self):
        with patch.object(dns,'_system',return_value=[ipaddress.ip_address(V4)]),patch.object(dns,'_query') as q:
            self.assertEqual(dns.resolve(HOST,443),V4)
            self.assertEqual(dns.resolve(V6,443),V6)
            q.assert_not_called()

    def test_fake_alias_and_cache(self):
        with patch.object(dns,'_system',return_value=[FAKE]),patch.object(dns,'_query',side_effect=answer) as q:
            self.assertEqual(dns.endpoints(HOST.upper()+'.',443),[V4,V6])
            self.assertEqual(dns.resolve(HOST,80),V4)
            self.assertEqual([c.args[:2] for c in q.call_args_list],[(HOST,'A'),(HOST,'AAAA')])
            dns.clear_dns()
            self.assertEqual(dns.resolve(HOST,443),V4)
            self.assertEqual(q.call_count,4)

    def test_zero_ttl(self):
        with patch.object(dns,'_system',return_value=[FAKE]),patch.object(dns,'_query',side_effect=lambda *a:answer(*a,ttl=0)) as q:
            for _ in range(2):
                self.assertEqual(dns.resolve(HOST,443),V4)
            self.assertEqual(q.call_count,4)

    def test_mixed_answers(self):
        for extra in ['10.0.0.8','127.0.0.1','169.254.169.254','::1','fd00::1','198.18.1.1','168.63.129.16']:
            with self.subTest(extra=extra),patch.object(dns,'_system',return_value=[ipaddress.ip_address(V4),ipaddress.ip_address(extra)]),patch.object(dns,'_query') as q:
                with self.assertRaises(dns.Blocked):
                    dns.resolve(HOST,443)
                q.assert_not_called()

    def test_local_and_numeric_literals(self):
        with patch.object(dns,'_system') as osquery,patch.object(dns,'_query') as q:
            for name in ['localhost','machine','internal.lan','dev.local','x.localhost','host.internal','x.arpa','1234','127.1','0x7f000001','198.19.86.28','::ffff:198.18.1.12','::ffff:127.0.0.1','64:ff9b::a00:1','2002:7f00:1::','169.254.169.254','100.64.1.1']:
                with self.subTest(name=name),self.assertRaises(dns.Blocked):
                    dns.resolve(name,443)
            osquery.assert_not_called()
            q.assert_not_called()

    def test_reject_bad_provider_data(self):
        for field,value in [('data','10.0.0.1'),('data','198.18.0.1'),('data','::1'),('name','unrelated.net'),('type',28),('TTL',-1)]:
            packet=answer(HOST,'A',0)
            packet['Answer'][-1][field]=value
            with self.subTest(field=field,value=value),self.assertRaises(dns.Blocked):
                dns._parse(packet,HOST,'A')
        for bad in [HOST,'x.local','127.0.0.1']:
            packet=answer(HOST,'A',0)
            packet['Answer'][0]['data']=bad
            with self.assertRaises(dns.Blocked):
                dns._parse(packet,HOST,'A')
        with self.assertRaises(dns.Blocked):
            dns._parse(answer('other.org','A',0),HOST,'A')

    def test_no_partial_fallback(self):
        with patch.object(dns,'_system',return_value=[FAKE]),patch.object(dns,'_query',side_effect=[answer(HOST,'A',0),dns.Retry('timeout')]),patch.object(net.socket,'create_connection') as connect:
            with self.assertRaises(dns.Retry):
                net.transfer('https://'+HOST+'/',5,1024)
            connect.assert_not_called()
            self.assertNotIn(HOST,dns._cache)

    def test_fixed_provider_no_redirect(self):
        with patch.object(dns,'_system',return_value=[FAKE]),patch.object(dns.http.client,'HTTPSConnection') as factory:
            client=factory.return_value
            client.getresponse.return_value.status=302
            with self.assertRaises(dns.Retry):
                dns._query(HOST,'A',time.monotonic()+4)
            self.assertEqual(factory.call_args.args,('cloudflare-dns.com',))
            self.assertTrue(factory.call_args.kwargs['context'].check_hostname)
            self.assertEqual(client.request.call_count,1)
            self.assertEqual(client.request.call_args.args,('GET','/dns-query?name=www.sample.org&type=A'))
            client.close.assert_called_once()

    def test_host_and_ip_pinning(self):
        with patch.object(dns,'_system',return_value=[FAKE]),patch.object(dns,'_query',side_effect=answer) as q,patch.object(net.http.client,'HTTPSConnection') as tls,patch.object(net.socket,'create_connection') as conn:
            client=tls.return_value
            resp=client.getresponse.return_value
            resp.length=3
            resp.read.return_value=b'abc'
            net.transfer('https://'+HOST+'/private-path?index=3',5,128)
            self.assertEqual(tls.call_args.args,(HOST,443))
            self.assertTrue(all(c.args[0]==HOST for c in q.call_args_list))
            client._create_connection((HOST,443))
            self.assertEqual(conn.call_args.args[0],(V4,443))

    def test_user_seed_normalization(self):
        items=net.split_urls([' quotes.toscrape.com/js/ ','https://quotes.toscrape.com/js/#foo','example.org?q=1','localhost','a.org/?token=x','file:///x','127.0.0.1'])
        self.assertEqual(items['urls'],['https://quotes.toscrape.com/js/','https://example.org/?q=1'])
        self.assertEqual(items['duplicates'],1)
        self.assertEqual(len(items['errors']),4)
        with self.assertRaises(net.Blocked):
            net.normalized('example.org/page')

if __name__=='__main__':
    unittest.main(verbosity=2)

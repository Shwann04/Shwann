"""Opt-in end-to-end check. Uses real public pages and an isolated workspace.
Run with the packaged Python, passing the extracted desktop directory and
a writable QA directory. Optional 3rd argument points to a staged payload.
"""
import json
from pathlib import Path
import sys
import tempfile
import time
import traceback

root, out = (Path(arg).resolve() for arg in sys.argv[1:3])
payload = Path(sys.argv[3]).resolve() if len(sys.argv)>3 else root
sys.path[:0] = [str(root/'app'), str(payload/'harvest-lib')]
import harvest_net as net
if payload != root:
    net.ROOT = payload
import harvest as h
from openpyxl import load_workbook

def field(label, selector, attr='text'):
    return dict(name=label, selector=selector, attr=attr, detail=False, many=False)

def run(s, base, label, seeds, **cfg):
    started = time.monotonic()
    validated = h.dispatch(s,'validate',{'lines':seeds})
    assert not validated['errors'], validated
    args = dict(title=label,cfg=cfg,urls=validated['urls'],folder=str(base),nonce=h.key())
    k = h.dispatch(s,'create',args)['id']
    while True:
        t = s.status(k)
        if t['state'] not in h.ACTIVE:
            break
        if time.monotonic()-started>180:
            raise TimeoutError(label)
        time.sleep(.2)
    print(label,t['state'],t['counts'],t['records'],'records',t['files'],'files',
          round(time.monotonic()-started,1),'s',flush=True)
    assert t['state']=='已完成', [x['msg'] for x in t['logs']]
    path = Path(t['folder'])
    for _ in range(60):
        if (path/'采集结果.json').is_file():
            manifest=json.loads((path/'采集结果.json').read_text('utf-8-sig'))
            if manifest['state']=='已完成':
                break
        time.sleep(.1)
    else:
        raise AssertionError("清单未完成")
    records = s.results(k,direction='asc')['items']
    assert len(records) == t['records'] and all(v['状态']=='成功' for v in records)
    book=load_workbook(path/'结果导出.xlsx',read_only=True)
    try:
        assert len(list(book.active.values))==len(records)+1
    finally:
        book.close()
    print('  ',list(dict.fromkeys(v['最终网址'] for v in records)),flush=True)
    return k,path,records

def quotes(s,base,js):
    label='动态翻页' if js else '静态翻页'
    k,path,rows = run(s,base,label,['quotes.toscrape.com/'+('js/' if js else '')],
                      mode='多页',pages=2,depth=2,interval=1,container='.quote',
                      kinds=['标题','文章','自定义'],fields=[field('引文','.text'),field('署名','.author')])
    assert len(rows)==20 and len({r['字段']['引文'] for r in rows})==20
    assert all(r['字段']['署名'] for r in rows) and 'page/2/' in rows[-1]['最终网址']
    assert 'world' in rows[0]['字段']['引文'] and rows[0]['字段']['署名']=='Albert Einstein'
    if js:
        for fmt in net.FORMATS:
            fn=s.export_results(k,fmt)
            assert fn.stat().st_size>100
            if fmt=='json':
                assert len(json.loads(fn.read_text('utf-8-sig')))==20
            elif fmt=='xlsx':
                wb = load_workbook(fn)
                assert len(list(wb.active.values))==21
                wb.close()
            else:
                assert 'Albert Einstein' in fn.read_text('utf-8-sig')
        print('  exports OK',net.FORMATS,flush=True)

def images(s,base):
    _,path,rows = run(s,base,'书目与原图',['books.toscrape.com'],interval=1,save=True,files=2,
        kinds=['标题','图片','自定义'],container='.product_pod',
        fields=[field('书名','h3 a','title'),field('价格','.price_color')])
    assert len(rows)==20 and rows[0]['字段']['书名']=='A Light in the Attic'
    assert all('£' in row['字段']['价格'] for row in rows)
    files=list((path/'图片').glob('*'))
    assert len(files)==2 and all(f.read_bytes().startswith(b'\xff\xd8\xff') for f in files)
    print('  JPEG bytes', [f.stat().st_size for f in files],flush=True)

def table(s,base):
    _,_,rows=run(s,base,'商品详情表格',['https://books.toscrape.com/catalogue/a-light-in-the-attic_1000/index.html'],
                 interval=1,kinds=['标题','文章','表格','链接'])
    data=rows[0]['字段']
    assert data['表格'][0][0][0]=='UPC' and len(data['表格'][0])>=7 and data['链接']
    assert 'A Light in the Attic' in data['正文']

def batch(s,base):
    _,_,rows=run(s,base,'跨站批量',['docs.python.org/zh-cn/3/tutorial/','https://docs.python.org/zh-cn/3/tutorial/#dup','https://www.python.org/'],
                 mode='批量',kinds=['标题','文章','链接'],timeout=60,retries=1)
    assert len(rows)==2 and all(x['字段']['正文'] for x in rows)
    assert {r['最终网址'] for r in rows}=={'https://docs.python.org/zh-cn/3/tutorial/','https://www.python.org/'}
    assert all('Python' in r['字段']['标题'] for r in rows)
    assert any('编程语言' in r['字段']['正文'] for r in rows)

if __name__=='__main__':
    failures=0
    with tempfile.TemporaryDirectory(dir=out) as temp:
        base=Path(temp)
        h.service=h.Service(base)
        try:
            s=h.service.store(1)
            s.allowed.add(temp)
            for case in [lambda:quotes(s,base,False),lambda:quotes(s,base,True),
                         lambda:images(s,base),lambda:table(s,base),lambda:batch(s,base)]:
                try:
                    case()
                except Exception:
                    failures+=1
                    traceback.print_exc()
        finally:
            h.service.close()
    print('Live cases passed:',5-failures,'/ 5',flush=True)
    sys.exit(int(bool(failures)))

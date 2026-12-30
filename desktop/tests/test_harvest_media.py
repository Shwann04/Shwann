"""Offline media and Chinese content regression tests. Uses bundled ffprobe."""
import asyncio
import gzip
import io
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

desktop=Path(__file__).resolve().parents[1]
lib=Path(os.environ.get('HARVEST_PAYLOAD',desktop))
sys.path[:0]=[str(desktop/'app'),str(lib/'harvest-lib')]
import harvest as h
import harvest_net as n
import harvest_files as f
from PIL import Image

URL='https://example.org/post/1'
def extract(content,**params):
    cfg=n.rules(dict(kinds=['标题','文章','图片','视频信息'],**params))
    return n.extract(content,URL,cfg)['data']

class Media(unittest.TestCase):
    def test_dom_and_gb(self):
        raw='<html><head><meta charset="gb2312"><meta name="PubDate" content="2025-01-03"></head><body>导航</body></html><div id="UCAP-CONTENT">中文正文</div>'
        source=n.utf8_page(n.unpack_body(gzip.compress(raw.encode('gb18030')),'gzip',4096))
        data=extract(source.decode('utf8'))
        self.assertIn('中文正文',data['正文'])
        self.assertNotIn('导航',data['正文'])
        self.assertEqual(data['发布日期'],'2025-01-03')

    def test_reject_bad_compression(self):
        for b in [b'invalid',gzip.compress(b'hello')[:-1],gzip.compress(b'a'*50000)]:
            with self.assertRaises(n.Blocked):n.unpack_body(b,'gzip',1024)

    def test_images(self):
        data=extract('<div><img src="/logo.png"><article><img data-original="p.jpg" src="blank.gif"><img srcset="s.png 1x, l.png 2x"><img data-src="p.jpg"><img src="pixel.png" width="1"><img src="x.png?token=hidden"></article></div>')
        self.assertEqual(data['图片'],['https://example.org/post/p.jpg','https://example.org/post/l.png'])

    def test_media_candidates(self):
        media=extract('<title>演示</title><video poster="c.png"><source src="a.mp4"><source src="b.ogg"></video><video data-cbcn-src="v.webm"></video><video src="playlist.m3u8"></video><a href="a.mp4">下载</a><meta property="og:video" content="/player.html">')
        self.assertEqual([x['类型'] for x in media['视频信息']],['直链','直链','分段流','播放器页面'])
        self.assertTrue(media['视频信息'][0]['封面'].endswith('/post/c.png'))

    def test_opt_in(self):
        self.assertFalse(n.rules({})['saveVideo'])
        for args in [dict(saveVideo=True),dict(saveVideo=1),dict(saveVideo=True,files=0,kinds=['视频信息'])]:
            with self.assertRaises(n.Blocked):n.rules(args)
        with self.assertRaises(n.Blocked):h.direct_media(URL+'.mp4',n.rules({}))
        media=extract('<video src="clip.mp4"></video>')
        items=f.make_files(dict(data=media,title='实测',final=URL),n.rules({}))
        self.assertFalse(any(i['kind']=='视频' for i in items))
        self.assertIn('视频信息',[i['kind'] for i in items])

    def test_video_container(self):
        for extension,codec in [('mp4','mpeg4'),('webm','libvpx')]:
            with tempfile.TemporaryDirectory() as td:
                video=Path(td)/('sample.'+extension)
                subprocess.run([str(desktop/'media/ffmpeg.exe'),'-v','error','-nostdin','-f','lavfi','-i','color=red:size=96x64:rate=5','-frames:v','5','-an','-c:v',codec,str(video)],check=True,timeout=15)
                self.assertEqual(f.extension('视频',video.read_bytes()),extension)
        for b in [b'<html>Login</html>',b'#EXTM3U',b'....ftypmoovmdat',b'not-video']:
            with self.assertRaises(n.Blocked):f.extension('视频',b)

    def test_player_is_not_a_file(self):
        class DenyNetwork:
            async def fetch(self,*args,**kwargs):
                raise AssertionError('player must not be requested')
        with tempfile.TemporaryDirectory() as td:
            cfg=n.rules(dict(kinds=['标题','视频信息'],saveVideo=True))
            page=n.extract('<title>公开课</title><meta property="og:video" content="/player.html">',URL,cfg)
            s=h.Store(Path(td)/'db',1);s.allowed.add(td)
            k=s.create('公开课',cfg,[URL],td,h.key())
            items=f.make_files(page,cfg)
            with patch.object(n.Transport,'fetch',side_effect=AssertionError) as fetch:
                asyncio.run(h.Service.attachments(DenyNetwork(),s,k,cfg,page,items))
                fetch.assert_not_called()
            s.commit(s.job(k),s.take(k),page,items,[])
            self.assertEqual(s.status(k)['warnings'],1)
            self.assertFalse(s.status(k)['downloads'])
            self.assertIn('播放器',s.results(k)['items'][0]['失败原因'])

    def test_partial_response(self):
        def send(url,*a):
            if url.endswith('robots.txt'):return 404,{},b''
            return 206,{},b'incomplete'
        with patch.object(n,'transfer',send),self.assertRaises(n.Blocked):
            asyncio.run(n.Transport().fetch(URL,interval=0))

if __name__=='__main__':
    unittest.main(verbosity=2)

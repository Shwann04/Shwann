#import "Mac.h"
typedef void (^Reply)(id, NSString *);
static NSString *const AppUA=@"Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148";
static BOOL playbackMirror(NSURL *u) {
    return u && !u.user && !u.password && (!u.port || u.port.integerValue==443 || u.port.integerValue==20443) && u.absoluteString.length<=16384 &&
        [u.scheme.lowercaseString isEqualToString:@"https"] &&
        [u.host.lowercaseString isEqualToString:@"vbbhbguhvujhid.jspcdn.cn"] &&
        [[NSPredicate predicateWithFormat:@"SELF MATCHES %@",@"^/[a-zA-Z0-9-]+\\.douyinvod\\.com/.*$"] evaluateWithObject:u.path];
}
static BOOL allowed(NSURL *u, BOOL media) {
    if (!u || ![u.scheme.lowercaseString isEqualToString:@"https"] || u.user || u.password || u.port ||
        !u.host.length || u.absoluteString.length>16384) return NO;
    if (media && [u.host.lowercaseString isEqualToString:@"v5-dy-ov-experiment.zjcdn.com"])return YES;
    NSString *expr=media ?
        @"^(?:[a-z0-9-]+\\.)*(?:douyinpic|douyinvod|douyin|iesdouyin|snssdk|bytecdn|byteimg|ixigua|365yg|xhscdn|xiaohongshu|kwimgs|yximgs|gifshow|kuaishou|kwai|ksapisrv|kwaicdn|kwaivideo|kspkg|douyincdn|bytevcloud|douyinstatic|rednote)\\.(?:com|net|cn)$" :
        @"^(?:[a-z0-9-]+\\.)*(?:douyin|iesdouyin|kuaishou|gifshow|chenzhongtech|xiaohongshu|xhslink|rednote)\\.com$";
    return [[NSPredicate predicateWithFormat:@"SELF MATCHES %@",expr] evaluateWithObject:u.host.lowercaseString];
}
static NSString *safeName(NSString *raw) {
    if (![raw isKindOfClass:[NSString class]] || !raw.length || raw.length>150) return @"Shwann";
    NSString *clean=[[raw.lastPathComponent componentsSeparatedByCharactersInSet:
        [NSCharacterSet characterSetWithCharactersInString:@":\\/\r\n\t"]] componentsJoinedByString:@"_"];
    return (!clean.length || [clean hasPrefix:@"."])?@"Shwann":clean;
}

@interface ShwannScene : NSObject <WKNavigationDelegate,WKScriptMessageHandlerWithReply,NSURLSessionTaskDelegate>
@property(nonatomic,strong) NSWindow *window;
@property(nonatomic,strong) WKWebView *web;
@property(nonatomic,strong) NSURL *local;
@property(nonatomic,strong) NSURLSession *session;
@end

@implementation ShwannScene
- (BOOL)applicationShouldTerminateAfterLastWindowClosed:(id)sender {return YES;}
- (void)applicationDidFinishLaunching:(id)note {
    NSApplication *app=[NSApplication sharedApplication];
    NSMenu *top=[NSMenu new],*main=[[NSMenu alloc] initWithTitle:@"Shwann"],*edit=[[NSMenu alloc] initWithTitle:@"Edit"];
    NSMenuItem *item=[NSMenuItem new],*item2=[NSMenuItem new];
    [top addItem:item];item.submenu=main;
    [top addItem:item2];item2.submenu=edit;
    [main addItemWithTitle:@"Quit Shwann" action:@selector(terminate:) keyEquivalent:@"q"];
    [edit addItemWithTitle:@"Undo" action:@selector(undo:) keyEquivalent:@"z"];
    [edit addItemWithTitle:@"Cut" action:@selector(cut:) keyEquivalent:@"x"];
    [edit addItemWithTitle:@"Copy" action:@selector(copy:) keyEquivalent:@"c"];
    [edit addItemWithTitle:@"Paste" action:@selector(paste:) keyEquivalent:@"v"];
    [edit addItemWithTitle:@"Select All" action:@selector(selectAll:) keyEquivalent:@"a"];
    app.mainMenu=top;
    CGRect rect={{0,0},{1000,720}};
    self.window=[[NSWindow alloc] initWithContentRect:rect styleMask:15 backing:2 defer:NO];
    self.window.releasedWhenClosed=NO;
    self.window.title=@"Shwann · 小帅子 2.4.7";
    self.window.minSize=(CGSize){430,520};
    WKWebViewConfiguration *configuration=[WKWebViewConfiguration new];
    [configuration.userContentController addScriptMessageHandlerWithReply:self contentWorld:[WKContentWorld pageWorld] name:@"shwann"];
    self.web=[[WKWebView alloc] initWithFrame:rect configuration:configuration];
    self.web.navigationDelegate=self;
    self.web.UIDelegate=self;
    self.window.contentView=self.web;
    [self.window center];[self.window makeKeyAndOrderFront:nil];[app activateIgnoringOtherApps:YES];
    NSURLSessionConfiguration *cfg=[NSURLSessionConfiguration ephemeralSessionConfiguration];
    cfg.timeoutIntervalForRequest=22;
    cfg.timeoutIntervalForResource=180;
    cfg.HTTPShouldSetCookies=NO;
    cfg.HTTPCookieStorage=nil;
    self.session=[NSURLSession sessionWithConfiguration:cfg delegate:self delegateQueue:[NSOperationQueue mainQueue]];
    self.local=[NSBundle.mainBundle URLForResource:@"index" withExtension:@"html"];
    [self.web loadFileURL:self.local allowingReadAccessToURL:self.local.URLByDeletingLastPathComponent];
}
- (void)webView:(WKWebView *)webView runOpenPanelWithParameters:(WKOpenPanelParameters *)params initiatedByFrame:(WKFrameInfo *)frame completionHandler:(void (^)(NSArray *))finish {
    NSOpenPanel *panel=[NSOpenPanel openPanel];
    panel.canChooseDirectories=NO;
    panel.allowsMultipleSelection=params.allowsMultipleSelection;
    finish([panel runModal]==1?panel.URLs:nil);
}
- (void)webView:(WKWebView *)webView runJavaScriptConfirmPanelWithMessage:(NSString *)message initiatedByFrame:(WKFrameInfo *)frame completionHandler:(void (^)(BOOL))finish {
    NSAlert *alert=[NSAlert new];alert.messageText=message;
    [alert addButtonWithTitle:@"Cancel"];[alert addButtonWithTitle:@"OK"];
    finish([alert runModal]==1001);
}
- (void)share:(NSURL *)file reply:(Reply)reply {
    NSSavePanel *panel=[NSSavePanel savePanel];panel.nameFieldStringValue=file.path.lastPathComponent;
    BOOL selected=[panel runModal]==1;
    BOOL ok=selected && [[NSData dataWithContentsOfURL:file options:NSDataReadingMappedIfSafe error:NULL] writeToURL:panel.URL atomically:YES];
    [NSFileManager.defaultManager removeItemAtURL:file.URLByDeletingLastPathComponent error:NULL];
    if(!selected)reply(@"cancelled",nil);else if(ok)reply(@"saved",nil);else reply(nil,@"Save failed");
}
- (void)webViewWebContentProcessDidTerminate:(WKWebView *)webView {
    [webView loadFileURL:self.local allowingReadAccessToURL:self.local.URLByDeletingLastPathComponent];
}
- (void)webView:(WKWebView *)webView decidePolicyForNavigationAction:(WKNavigationAction *)action decisionHandler:(void (^)(WKNavigationActionPolicy))finish {
    NSURL *url=action.request.URL;
    finish((url.isFileURL && [url.path isEqualToString:self.local.path]) ? WKNavigationActionPolicyAllow : WKNavigationActionPolicyCancel);
}
- (void)URLSession:(NSURLSession *)session task:(NSURLSessionTask *)task willPerformHTTPRedirection:(NSHTTPURLResponse *)response newRequest:(NSURLRequest *)request completionHandler:(void (^)(NSURLRequest *))completion {
    BOOL media=[task.taskDescription isEqualToString:@"download"];
    NSMutableURLRequest *next=[request mutableCopy];
    if ([next.URL.scheme.lowercaseString isEqualToString:@"http"]) {
        NSURLComponents *parts=[NSURLComponents componentsWithURL:next.URL resolvingAgainstBaseURL:NO];
        parts.scheme=@"https"; next.URL=parts.URL;
    }
    [next setValue:@"*/*" forHTTPHeaderField:@"Accept"];
    [next setValue:AppUA forHTTPHeaderField:@"User-Agent"];
    BOOL mirror=media && playbackMirror(next.URL) && response.URL.host.length &&
        [next.URL.path hasPrefix:[[@"/" stringByAppendingString:response.URL.host.lowercaseString] stringByAppendingString:@"/"]];
    completion((allowed(next.URL,media)||mirror)?next:nil);
}
- (NSURL *)tempFile:(NSString *)name {
    NSURL *folder=[[NSURL fileURLWithPath:NSTemporaryDirectory()] URLByAppendingPathComponent:NSUUID.UUID.UUIDString];
    if (![NSFileManager.defaultManager createDirectoryAtURL:folder withIntermediateDirectories:YES attributes:nil error:NULL])return nil;
    return [folder URLByAppendingPathComponent:safeName(name)];
}
- (void)userContentController:(WKUserContentController *)controller didReceiveScriptMessage:(WKScriptMessage *)message replyHandler:(Reply)reply {
    if (!message.frameInfo.isMainFrame || message.webView!=self.web || ![self.web.URL.path isEqualToString:self.local.path] ||
       ![message.body isKindOfClass:[NSDictionary class]]) { reply(nil,@"Invalid context");return; }
    NSDictionary *body=message.body;
    NSString *op=body[@"action"],*name=body[@"name"];
    if (![op isKindOfClass:[NSString class]]){reply(nil,@"Invalid request");return;}
    if ([op isEqualToString:@"file"]) {
        NSString *key=body[@"key"],*value=body[@"value"];
        if (![key isKindOfClass:[NSString class]] || ![[NSPredicate predicateWithFormat:@"SELF MATCHES %@",@"^(index|[a-z0-9]{8,32})$"] evaluateWithObject:key]) {
            reply(nil,@"Invalid key");return;
        }
        NSFileManager *fm=NSFileManager.defaultManager;
        NSURL *dir=[fm URLForDirectory:NSApplicationSupportDirectory inDomain:NSUserDomainMask appropriateForURL:nil create:YES error:NULL];
        dir=[dir URLByAppendingPathComponent:@"Shwann"];
        if (!dir || ![fm createDirectoryAtURL:dir withIntermediateDirectories:YES attributes:nil error:NULL]){reply(nil,@"Storage unavailable");return;}
        NSURL *file=[dir URLByAppendingPathComponent:[@"library-" stringByAppendingString:key]];
        if (value==nil) {
            if (![fm fileExistsAtPath:file.path]) {reply(@"",nil);return;}
            NSString *saved=[NSString stringWithContentsOfURL:file encoding:NSUTF8StringEncoding error:NULL];
            if(saved)reply(saved,nil);else reply(nil,@"Read error");
            return;
        }
        if (![value isKindOfClass:[NSString class]] || value.length>112000000) {reply(nil,@"Invalid size");return;}
        BOOL success=value.length ? [value writeToURL:file atomically:YES encoding:NSUTF8StringEncoding error:NULL] :
            (![fm fileExistsAtPath:file.path] || [fm removeItemAtURL:file error:NULL]);
        if(success)reply(@"ok",nil);else reply(nil,@"Write error");
        return;
    }
    if ([op isEqualToString:@"export"]) {
        NSString *raw=body[@"base64"];
        if (![raw isKindOfClass:[NSString class]]||raw.length>112000000) {reply(nil,@"Invalid file");return;}
        NSData *data=[[NSData alloc] initWithBase64EncodedString:raw options:0];
        NSURL *dest=[self tempFile:name];
        if (!dest || !data.length || ![data writeToURL:dest atomically:YES]){reply(nil,@"Export failed");return;}
        [self share:dest reply:reply];return;
    }
    BOOL media=[op isEqualToString:@"download"];
    if (![body[@"url"] isKindOfClass:[NSString class]]) {reply(nil,@"Invalid address");return;}
    NSURL *url=[NSURL URLWithString:body[@"url"]];
    BOOL bookLink=[op isEqualToString:@"open"] && ([body[@"url"] isEqualToString:@"https://www.gutenberg.org/ebooks/24264"] || [body[@"url"] isEqualToString:@"https://www.qidian.com/book/1209977/"] || [body[@"url"] isEqualToString:@"https://www.zongheng.com/detail/672340?tabsName=catalogue"]);
    BOOL releaseLink=[op isEqualToString:@"open"] && [body[@"url"] isEqualToString:@"https://github.com/Shwann04/Shwann/releases/latest"];
    NSString *galleryPage=@"https://prompt.qqsrc.com/gallery?seed=5622029109";
    BOOL galleryLink=[op isEqualToString:@"open"] && ([body[@"url"] isEqualToString:galleryPage] ||
       [body[@"url"] hasPrefix:[galleryPage stringByAppendingString:@"&q="]] ||
       [body[@"url"] hasPrefix:[galleryPage stringByAppendingString:@"&cat="]]);
    if (!bookLink && !releaseLink && !galleryLink && !allowed(url,media)) {reply(nil,@"Blocked address");return;}
    if ([op isEqualToString:@"open"]) {
        [[NSWorkspace sharedWorkspace] openURL:url];
        reply(@"opened",nil);return;
    }
    if (!media && ![op isEqualToString:@"read"]) {reply(nil,@"Invalid method");return;}
    NSMutableURLRequest *req=[NSMutableURLRequest requestWithURL:url];
    [req setValue:@"*/*" forHTTPHeaderField:@"Accept"];
    [req setValue:AppUA forHTTPHeaderField:@"User-Agent"];
    if (media) {
        NSString *ref=([url.host containsString:@"xhscdn"]||[url.host containsString:@"xiaohongshu"])?@"https://www.xiaohongshu.com/":
            ([url.host containsString:@"imgs"]||[url.host containsString:@"kwai"]||[url.host containsString:@"kuaishou"])?@"https://www.kuaishou.com/":@"https://www.douyin.com/";
        [req setValue:ref forHTTPHeaderField:@"Referer"];
    }
    NSURLSessionDownloadTask *task=[self.session downloadTaskWithRequest:req completionHandler:^(NSURL *tmp,NSURLResponse *response,NSError *error){
        if (!tmp || error || !(allowed(response.URL,media)||(media&&playbackMirror(response.URL))) || [(NSHTTPURLResponse *)response statusCode]!=200) {reply(nil,@"Unavailable");return;}
        if (!media) {
            NSData *data=[NSData dataWithContentsOfURL:tmp options:NSDataReadingMappedIfSafe error:NULL];
            if (!data.length || data.length>4000000) {reply(nil,@"Invalid page");return;}
            NSString *html=[[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding];
            if (!html) {reply(nil,@"Empty response");return;}
            reply(@{@"html":html,@"url":response.URL.absoluteString},nil);
        }else{
            NSString *mime=response.MIMEType.lowercaseString;
            if (!([mime hasPrefix:@"video/"]||([mime hasPrefix:@"image/"]&&![mime containsString:@"svg"])||[mime isEqualToString:@"application/octet-stream"])) {
                reply(nil,@"Invalid media type");return;
            }
            // Extensionless artwork can be WebP even when the page suggests JPEG.
            NSString *ext=@{@"image/webp":@"webp",@"image/png":@"png",@"image/jpeg":@"jpg",
                            @"image/gif":@"gif",@"image/avif":@"avif",@"image/heic":@"heic",
                            @"video/mp4":@"mp4",@"video/quicktime":@"mov",@"video/webm":@"webm"}[mime ?: @""];
            NSURL *target=[self tempFile:ext ? [name.stringByDeletingPathExtension stringByAppendingPathExtension:ext] : name];
            if (!target || ![NSFileManager.defaultManager moveItemAtURL:tmp toURL:target error:NULL]) {reply(nil,@"Save failed");return;}
            [self share:target reply:reply];
        }
    }];
    task.taskDescription=op;
    [task resume];
}
@end


int main(int argc,char *argv[]){
 @autoreleasepool {
   NSApplication *app=[NSApplication sharedApplication];
   [app setActivationPolicy:0];
   __attribute__((objc_precise_lifetime)) ShwannScene *owner=[ShwannScene new];
   app.delegate=owner;
   [app run];
 }
 return 0;
}

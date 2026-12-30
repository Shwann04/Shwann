// Minimal arm64 declarations for cross compilation. Xcode uses the SDK headers instead.
#if defined(__x86_64__)
typedef signed char BOOL;
#else
typedef _Bool BOOL;
#endif
 typedef unsigned long NSUInteger; typedef long NSInteger;
#define nil ((id)0)
#define NULL ((void *)0)
#define NO 0
#define YES 1
#define NSUTF8StringEncoding 4
#define NSDataReadingMappedIfSafe 1
#define UIScrollViewContentInsetAdjustmentNever 2
typedef struct CGPoint {double x,y;} CGPoint;
typedef struct CGSize {double width,height;} CGSize;
typedef struct CGRect {CGPoint origin;CGSize size;} CGRect;
typedef NSInteger WKNavigationActionPolicy;
#define WKNavigationActionPolicyAllow 1
#define WKNavigationActionPolicyCancel 0
@class NSOperationQueue,NSUUID,NSURL,NSDictionary,NSArray,NSString,NSError,NSURLResponse,NSURLRequest,NSURLSessionDownloadTask,UIView,UIViewController,UIWindow,UISceneSession,UISceneConnectionOptions,UIScene,UIWindowScene,WKWebView,WKUserContentController,WKWebViewConfiguration;
@protocol UIApplicationDelegate @end
@protocol UIWindowSceneDelegate @end
@protocol WKNavigationDelegate @end
@protocol WKScriptMessageHandlerWithReply @end
@protocol NSURLSessionTaskDelegate @end
__attribute__((objc_root_class))
@interface NSObject
+(id)alloc;
+(id)new;
+(Class)class;
-(BOOL)isKindOfClass:(Class)c;
-(id)mutableCopy;
@end
@interface NSNumber:NSObject
@property(readonly) NSInteger integerValue;
@end
@interface NSArray:NSObject
+(id)arrayWithObjects:(const id[])objects count:(NSUInteger)n;
-(NSString *)componentsJoinedByString:(NSString *)s;
@end
@interface NSDictionary:NSObject
+(instancetype)dictionary;
+(id)dictionaryWithObjects:(const id[])values forKeys:(const id[])keys count:(NSUInteger)n;
-(id)objectForKeyedSubscript:(id)key;
@end
@interface NSCharacterSet:NSObject
+(instancetype)characterSetWithCharactersInString:(NSString *)s;
@end
@interface NSString:NSObject
@property(readonly) NSString *stringByDeletingPathExtension;
-(NSString *)stringByAppendingPathExtension:(NSString *)extension;
-(NSString *)stringByAppendingString:(NSString *)s;
+(instancetype)stringWithContentsOfURL:(NSURL *)url encoding:(NSUInteger)encoding error:(NSError **)err;
-(BOOL)writeToURL:(NSURL *)url atomically:(BOOL)flag encoding:(NSUInteger)encoding error:(NSError **)err;
@property(readonly) NSUInteger length;
@property(readonly) NSString *lowercaseString,*lastPathComponent;
-(BOOL)isEqualToString:(NSString *)s;
-(BOOL)containsString:(NSString *)s;
-(BOOL)hasPrefix:(NSString *)s;
-(NSArray *)componentsSeparatedByCharactersInSet:(NSCharacterSet *)s;
-(instancetype)initWithData:(id)data encoding:(NSUInteger)encoding;
@end
@interface NSUUID:NSObject
+(NSUUID *)UUID;
@property(readonly) NSString *UUIDString;
@end
@interface NSPredicate:NSObject
+(instancetype)predicateWithFormat:(NSString *)s,...;
-(BOOL)evaluateWithObject:(id)obj;
@end
@interface NSURL:NSObject
@property(readonly) NSString *host,*user,*scheme,*password,*absoluteString,*path;
@property(readonly) NSNumber *port;
@property(readonly) BOOL isFileURL;
@property(readonly) NSURL *URLByDeletingLastPathComponent;
+(instancetype)URLWithString:(NSString *)s;
+(instancetype)fileURLWithPath:(NSString *)s;
-(NSURL *)URLByAppendingPathComponent:(NSString *)s;
@end
@interface NSBundle:NSObject
+(NSBundle *)mainBundle;
-(NSURL *)URLForResource:(NSString *)s withExtension:(NSString *)type;
@end
@interface NSURLComponents:NSObject
@property(copy) NSString *scheme;
@property(readonly) NSURL *URL;
+(instancetype)componentsWithURL:(NSURL *)url resolvingAgainstBaseURL:(BOOL)flag;
@end
@interface NSURLRequest:NSObject
@property(readonly) NSURL *URL;
+(instancetype)requestWithURL:(NSURL *)url;
@end
@interface NSMutableURLRequest:NSURLRequest
@property(copy) NSURL *URL;
-(void)setValue:(NSString *)v forHTTPHeaderField:(NSString *)field;
@end
@interface NSURLResponse:NSObject
@property(readonly) NSString *MIMEType;
@property(readonly) NSURL *URL;
@end
@interface NSHTTPURLResponse:NSURLResponse
@property(readonly) NSInteger statusCode;
@end
@interface NSOperationQueue:NSObject
+(NSOperationQueue *)mainQueue;
@end
@interface NSURLSessionTask:NSObject
@property(copy) NSString *taskDescription;
-(void)resume;
@end
@interface NSURLSessionDownloadTask:NSURLSessionTask @end
@interface NSURLSessionConfiguration:NSObject
+(instancetype)ephemeralSessionConfiguration;
@property double timeoutIntervalForRequest,timeoutIntervalForResource;
@property BOOL HTTPShouldSetCookies;
@property(strong) id HTTPCookieStorage;
@end
@interface NSURLSession:NSObject
+(instancetype)sessionWithConfiguration:(NSURLSessionConfiguration *)cfg delegate:(id)delegate delegateQueue:(NSOperationQueue *)q;
-(NSURLSessionDownloadTask *)downloadTaskWithRequest:(NSURLRequest *)req completionHandler:(void (^)(NSURL *,NSURLResponse *,NSError *))callback;
-(void)invalidateAndCancel;
@end
@interface NSData:NSObject
@property(readonly) NSUInteger length;
-(instancetype)initWithBase64EncodedString:(NSString *)s options:(NSUInteger)options;
+(instancetype)dataWithContentsOfURL:(NSURL *)url options:(NSUInteger)options error:(NSError **)err;
-(BOOL)writeToURL:(NSURL *)url atomically:(BOOL)flag;
@end
#define NSApplicationSupportDirectory 14
#define NSUserDomainMask 1
@interface NSFileManager:NSObject
-(BOOL)fileExistsAtPath:(NSString *)path;
-(NSURL *)URLForDirectory:(NSUInteger)directory inDomain:(NSUInteger)domain appropriateForURL:(NSURL *)url create:(BOOL)create error:(NSError **)err;
+(NSFileManager *)defaultManager;
-(BOOL)createDirectoryAtURL:(NSURL *)url withIntermediateDirectories:(BOOL)flag attributes:(NSDictionary *)attrs error:(NSError **)err;
-(BOOL)removeItemAtURL:(NSURL *)url error:(NSError **)err;
-(BOOL)moveItemAtURL:(NSURL *)url toURL:(NSURL *)destination error:(NSError **)err;
@end
extern NSString *NSTemporaryDirectory(void);
@interface UIResponder:NSObject @end
@interface UIApplication:UIResponder
+(UIApplication *)sharedApplication;
-(void)openURL:(NSURL *)url options:(NSDictionary *)options completionHandler:(void(^)(BOOL))completion;
@end
@interface UIView:UIResponder
@property CGRect bounds;
@end
@interface UIPopoverPresentationController:NSObject
@property(strong) UIView *sourceView;
@property CGRect sourceRect;
@end
@interface UIViewController:UIResponder
@property(strong) UIView *view;
@property(readonly) UIViewController *presentedViewController;
@property(readonly) UIPopoverPresentationController *popoverPresentationController;
-(void)presentViewController:(UIViewController *)vc animated:(BOOL)flag completion:(void (^)(void))completion;
@end
@interface UIActivityViewController:UIViewController
-(instancetype)initWithActivityItems:(NSArray *)items applicationActivities:(NSArray *)activities;
@property(copy) void (^completionWithItemsHandler)(NSString *,BOOL,NSArray *,NSError *);
@end
@interface UIScrollView:UIView
@property NSInteger contentInsetAdjustmentBehavior;
@end
@interface UIWindow:UIView
-(instancetype)initWithWindowScene:(UIWindowScene *)scene;
@property(strong) UIViewController *rootViewController;
-(void)makeKeyAndVisible;
@end
@interface WKContentWorld:NSObject
+(WKContentWorld *)pageWorld;
@end
@interface WKUserContentController:NSObject
-(void)addScriptMessageHandlerWithReply:(id)handler contentWorld:(WKContentWorld *)world name:(NSString *)name;
-(void)removeScriptMessageHandlerForName:(NSString *)name contentWorld:(WKContentWorld *)world;
@end
@interface WKWebViewConfiguration:NSObject
@property BOOL allowsInlineMediaPlayback;
@property(readonly) WKUserContentController *userContentController;
@end
@interface WKWebView:UIView
-(instancetype)initWithFrame:(CGRect)bounds configuration:(WKWebViewConfiguration *)configuration;
@property(weak) id navigationDelegate;
@property(readonly) NSURL *URL;
@property(readonly) UIScrollView *scrollView;
@property(readonly) WKWebViewConfiguration *configuration;
-(id)loadFileURL:(NSURL *)url allowingReadAccessToURL:(NSURL *)folder;
@end
@interface WKFrameInfo:NSObject
@property(readonly) BOOL isMainFrame;
@end
@interface WKScriptMessage:NSObject
@property(readonly) WKFrameInfo *frameInfo;
@property(readonly) WKWebView *webView;
@property(readonly) id body;
@end
@interface WKNavigationAction:NSObject
@property(readonly) NSURLRequest *request;
@end
extern int UIApplicationMain(int,char **,NSString *,NSString *);

@class NSMenu;
@interface NSApplication:NSObject
+(instancetype)sharedApplication;
@property(weak) id delegate;
@property(strong) NSMenu *mainMenu;
-(BOOL)setActivationPolicy:(NSInteger)policy;
-(void)activateIgnoringOtherApps:(BOOL)flag;
-(void)run;
-(void)terminate:(id)sender;
@end
@interface NSMenuItem:NSObject
@property(strong) NSMenu *submenu;
@end
@interface NSMenu:NSObject
-(instancetype)initWithTitle:(NSString *)title;
-(void)addItem:(NSMenuItem *)item;
-(NSMenuItem *)addItemWithTitle:(NSString *)title action:(SEL)action keyEquivalent:(NSString *)key;
@end
@interface NSWindow:NSObject
-(instancetype)initWithContentRect:(CGRect)rect styleMask:(NSUInteger)mask backing:(NSUInteger)backing defer:(BOOL)flag;
@property(copy) NSString *title;
@property(strong) id contentView;
@property BOOL releasedWhenClosed;
@property CGSize minSize;
-(void)makeKeyAndOrderFront:(id)sender;
-(void)center;
@end
@interface WKWebView (Mac)
@property(weak) id UIDelegate;
@end
@interface WKOpenPanelParameters:NSObject
@property(readonly) BOOL allowsMultipleSelection;
@end
@interface NSSavePanel:NSObject
+(instancetype)savePanel;
@property(copy) NSString *nameFieldStringValue;
@property(readonly) NSURL *URL;
-(NSInteger)runModal;
@end
@interface NSOpenPanel:NSSavePanel
+(instancetype)openPanel;
@property BOOL allowsMultipleSelection,canChooseDirectories;
@property(readonly) NSArray *URLs;
@end
@interface NSAlert:NSObject
@property(copy) NSString *messageText;
-(id)addButtonWithTitle:(NSString *)label;
-(NSInteger)runModal;
@end
@interface NSWorkspace:NSObject
+(instancetype)sharedWorkspace;
-(BOOL)openURL:(NSURL *)url;
@end

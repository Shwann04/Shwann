def tbd(name,symbols):
    file=Path('Toolchain')/(name+'.tbd')
    full='/System/Library/Frameworks/'+name+'.framework/'+name
    if name=='System':full='/usr/lib/libSystem.B.dylib'
    if name=='objc':full='/usr/lib/libobjc.A.dylib'
    file.write_text('''--- !tapi-tbd
tbd-version:     4
targets:         [ arm64-macos ]
install-name:    '%s'
exports:
  - targets:      [ arm64-macos ]
    symbols:      [ %s ]
...
'''%(full,', '.join(symbols.split())),'ascii')
    return str(file)
libs=[tbd('System','dyld_stub_binder __NSConcreteGlobalBlock _memcpy _memset __Block_copy __Block_release ___stack_chk_fail ___stack_chk_guard __NSConcreteStackBlock __Block_object_assign __Block_object_dispose'),
      tbd('objc','_objc_msgSendSuper2 _objc_retainAutorelease _objc_retainAutoreleaseReturnValue _objc_release _objc_unsafeClaimAutoreleasedReturnValue _objc_msgSend _objc_retainAutoreleasedReturnValue _objc_alloc _objc_retain _objc_autoreleaseReturnValue _objc_storeStrong _objc_autoreleasePoolPop _objc_autoreleasePoolPush __objc_empty_cache _OBJC_METACLASS_$_NSObject _objc_retainBlock _objc_alloc_init'),
      tbd('CoreFoundation','___CFConstantStringClassReference'),
      tbd('Foundation','_NSTemporaryDirectory '+' '.join('_OBJC_CLASS_$_NS'+t for t in 'Object URLSessionConfiguration URLSession OperationQueue Bundle URLComponents FileManager Array URL UUID Dictionary String Data MutableURLRequest Predicate CharacterSet'.split())),
      tbd('AppKit',' '.join('_OBJC_CLASS_$_NS'+t for t in 'Application Menu MenuItem Window Workspace OpenPanel SavePanel Alert'.split())),
      tbd('WebKit','_OBJC_CLASS_$_WKWebViewConfiguration _OBJC_CLASS_$_WKContentWorld _OBJC_CLASS_$_WKWebView')]

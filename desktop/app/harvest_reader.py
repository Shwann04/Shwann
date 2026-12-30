"""Load only the bundled Crawl4AI text component, without starting optional LLM clients."""
from crawl4ai.html2text import CustomHTML2Text

def markdown(html, base):
    converter = CustomHTML2Text(baseurl=base, bodywidth=0)
    converter.ignore_images = converter.ignore_links = True
    converter.ignore_mailto_links = True
    converter.escape_snob = True
    return converter.handle(html).strip()

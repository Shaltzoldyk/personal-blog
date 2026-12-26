#!/usr/bin/env python3
"""Regenerate the post list, the RSS feed, and sitemap (Python 3, no dependencies)."""
from datetime import datetime, timezone
from email.utils import format_datetime
from html import escape, unescape
from pathlib import Path
import re
import xml.etree.ElementTree as ET

ROOT=Path(__file__).resolve().parent
BASE_URL="https://www.shaltzsmoldik.xyz"
ORDER=["trade-framework.html","thermodynamics-of-friendship.html","the-permanent-underclass-is-not-as-bad-as-one-might-think.html"]
SKIP={"template.html","doom-part1.html","future-is-a-trade.html"}

def posts():
    paths=[p for p in (ROOT/"posts").glob("*.html") if p.name not in SKIP]
    paths.sort(key=lambda p:(ORDER.index(p.name) if p.name in ORDER else len(ORDER),p.name))
    result=[]
    for path in paths:
        s=path.read_text(encoding="utf-8")
        title=re.search(r"<title>(.*?)\s*\|\s*Shaltz</title>",s,re.I|re.S)
        desc=re.search(r'<meta\s+name=["\']description["\']\s+content=["\'](.*?)["\']',s,re.I|re.S)
        date=re.search(r'<time[^>]*datetime=["\'](\d{4}-\d{2}-\d{2})["\']',s,re.I)
        result.append(dict(name=path.name,title=unescape(title.group(1).strip()) if title else path.stem,desc=unescape(desc.group(1)) if desc else "",date=date.group(1) if date else None,url=BASE_URL+"/posts/"+path.name))
    return result

def build():
    articles=posts()
    index=ROOT/"index.html"
    text=index.read_text(encoding="utf-8")
    items="\n".join(f'<li>\n<a href="posts/{escape(p["name"],quote=True)}">\n{escape(p["title"])}\n</a>\n</li>' for p in articles)
    text,n=re.subn(r'(<ul id="post-list">).*?(</ul>)',lambda m:m[1]+"\n\n"+items+"\n\n"+m[2],text,count=1,flags=re.S)
    if n!=1: raise RuntimeError("Cannot locate post-list")
    index.write_text(text,encoding="utf-8")
    atom="http://www.w3.org/2005/Atom"; ET.register_namespace("atom",atom)
    rss=ET.Element("rss",version="2.0"); channel=ET.SubElement(rss,"channel")
    for k,v in (("title","Shaltz"),("link",BASE_URL+"/"),("description","I like putting odds on things ten years out. Ask me when I last called a friend and I’ll probably have to check."),("language","en"),("lastBuildDate",format_datetime(datetime.now(timezone.utc)))): ET.SubElement(channel,k).text=v
    ET.SubElement(channel,f"{{{atom}}}link",href=BASE_URL+"/Feed.xml",rel="self",type="application/rss+xml")
    for p in articles:
        item=ET.SubElement(channel,"item")
        for k,v in (("title",p["title"]),("link",p["url"]),("guid",p["url"]),("description",p["desc"])): ET.SubElement(item,k).text=v
        if p["date"]: ET.SubElement(item,"pubDate").text=format_datetime(datetime.fromisoformat(p["date"]).replace(tzinfo=timezone.utc))
    ET.indent(rss)
    ET.ElementTree(rss).write(ROOT/"Feed.xml",encoding="utf-8",xml_declaration=True)
    urls=ET.Element("urlset",xmlns="http://www.sitemaps.org/schemas/sitemap/0.9")
    for url in [BASE_URL+"/"]+[p["url"] for p in articles]:
        entry=ET.SubElement(urls,"url"); ET.SubElement(entry,"loc").text=url
    ET.indent(urls);ET.ElementTree(urls).write(ROOT/"sitemap.xml",encoding="utf-8",xml_declaration=True)
    print(f"Built index, feed and sitemap for {len(articles)} posts.")
if __name__=="__main__": build()

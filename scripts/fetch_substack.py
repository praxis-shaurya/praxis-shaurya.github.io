"""Fetch the latest Substack posts and save them to posts.json for the site."""
import json, re, sys, urllib.request
import xml.etree.ElementTree as ET
from email.utils import parsedate_to_datetime

FEED = "https://shauryadoesstuff.substack.com/feed"
KEEP = 5

req = urllib.request.Request(FEED, headers={"User-Agent": "Mozilla/5.0 (SD-16 site feed bot)"})
try:
    raw = urllib.request.urlopen(req, timeout=30).read()
except Exception as e:
    print("Could not fetch feed:", e)
    sys.exit(0)          # keep the old posts.json rather than failing the run

posts = []
for item in ET.fromstring(raw).iter("item"):
    title = (item.findtext("title") or "").strip()
    link = (item.findtext("link") or "").strip()
    date = item.findtext("pubDate") or ""
    desc = re.sub(r"<[^>]+>", "", item.findtext("description") or "").strip()
    try:
        d = parsedate_to_datetime(date)
        iso, short = d.date().isoformat(), d.strftime("%d %b").upper()
    except Exception:
        iso, short = "", ""
    if title and link:
        posts.append({"title": title, "url": link, "date": iso, "short": short, "blurb": desc[:160]})
    if len(posts) >= KEEP:
        break

with open("posts.json", "w", encoding="utf-8") as f:
    json.dump(posts, f, ensure_ascii=False, indent=2)
print(f"Saved {len(posts)} posts")

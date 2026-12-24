"""Standalone Continuum × Kotoba AI posting to X and Threads via Buffer."""
import argparse
import json
import os
from pathlib import Path
import sys
from datetime import date, datetime, timedelta, time, timezone
from urllib.parse import urlparse
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError
from zoneinfo import ZoneInfo

TZ = ZoneInfo("Asia/Kuala_Lumpur")
SLOTS = (("morning", 9), ("afternoon", 15), ("evening", 21))
KEYS = tuple(f"{network}_{slot}" for slot, _ in SLOTS for network in ("x", "threads"))
EVENING_KEYS = ("x_evening", "threads_evening")
FIRST_DAY_TIP_KEYS = ("x_afternoon", "threads_afternoon", "x_evening", "threads_evening")
FIRST_DAY_INTROS = {
    "x_morning": ("👋 We're Continuum × Kotoba. 🇯🇵 Kotoba is live: practical Japanese for travelers. "
                  "🌍 Continuum is in development: AI self-study + human teachers, with progress connected. "
                  "Our goal? Bring people and cultures closer through language."),
    "threads_morning": ("Hi, world! 👋 We're Continuum × Kotoba.\n\n"
                        "🇯🇵 Kotoba is live: practical Japanese for real-life travel.\n"
                        "🧠 Continuum is in development: connecting AI self-study with human teachers, "
                        "so learning progress can carry across both.\n\n"
                        "Our mission? Make language a bridge between people and cultures. "
                        "Here we'll share Japanese tips and our behind-the-scenes journey. 🌍"),
}

def launch_date():
    """The one approved brand-introduction date, read from configuration."""
    return date.fromisoformat(os.getenv("INTRO_POST_DATE") or "2026-10-19")


def first_day(day):
    """Keep the already approved first-day six-post batch unchanged."""
    return day == launch_date()


# Rotate one non-English language per day, aligned across X and Threads.
# The first day is deliberately excluded; it already has six approved posts.
ROTATION = ("Japanese", "Portuguese", "Spanish", "French", "Simplified Chinese")
MULTILINGUAL_SLOTS = {
    "Japanese": "evening",  # Japanese is for Continuum behind the scenes, NOT Japanese tips.
    "Portuguese": "morning",
    "Spanish": "morning",
    "French": "morning",
    "Simplified Chinese": "morning",
}


def multilingual_plan(day):
    """Return (language, two post keys) or None on/before brand launch day."""
    offset = (day - launch_date()).days - 1
    if offset < 0:
        return None
    language = ROTATION[offset % len(ROTATION)]
    slot = MULTILINGUAL_SLOTS[language]
    return language, ("x_" + slot, "threads_" + slot)

TOPICS = [
    "ordering at a cafe in Japan", "asking for directions in Japan",
    "checking into a hotel", "using a train station", "asking whether a shop accepts cards",
    "polite ways to get someone's attention", "food preferences and allergies without medical advice",
    "requesting a receipt", "understanding simple Japanese greetings",
    "shopping for souvenirs", "asking someone to repeat slowly",
    "useful numbers and counters for travel", "asking where the bathroom is",
    "making a reservation", "understanding polite vs casual language",
    "everyday pronunciation practice", "handling common misunderstandings",
    "small language-learning habits", "making language practice stick",
    "preparing for a first conversation",
]

# Operator-reviewed, public-safe copy; this file is never supplied to a model.
# Automated drafts have no access to repository notes or deployment metadata.
RELEASE_BRIEFS = Path(__file__).with_name("release_briefs.json")
RELEASE_STAGES = {"live-web", "testflight", "staging", "in-testing"}
MAX_EVIDENCE_AGE_DAYS = 3
EVERGREEN_EVENINGS = {
    "English": (
        {
            "x_evening": "Take one phrase you already know and use it in a new situation. Could your café order become a request at a hotel?",
            "threads_evening": "A small speaking challenge: take a familiar sentence and change just one detail. Try a new place, time or person. How does that change what you'd say?",
        },
        {
            "x_evening": "Before you open your notes, try recalling one phrase from your last lesson out loud. Then check what you missed.",
            "threads_evening": "Instead of rereading a whole page of notes, try recalling one line from yesterday without looking. Say it out loud, check it, and try it once more.",
        },
        {
            "x_evening": "Pick a sentence you might actually need this week. Try saying it once to a friend and once to a stranger. What changes?",
            "threads_evening": "Think of an everyday request, like asking someone to repeat a word. How would you say it to a friend versus someone you just met?",
        },
    ),
    "Japanese": (
        {
            "x_evening": "今日の語学メモから一文だけ。ノートを閉じて、まず声に出してみよう。思い出せなかったところが、次の復習ポイント。",
            "threads_evening": "覚えたフレーズを見直す前に、昨日の一文を何も見ずに言ってみる。詰まったところだけ確かめて、もう一度。今日はどんな一文を思い出しますか？",
        },
        {
            "x_evening": "昨日覚えたフレーズ、今日は場所を変えて使ってみよう。カフェで使った一文、ホテルならどう言い換える？",
            "threads_evening": "同じ表現でも、相手が友だちか初対面の人かで言い方が変わることがあります。よく使うお願いを一つ選んで、両方の言い方を試してみませんか？",
        },
    ),
}


def evening_language(day):
    plan = multilingual_plan(day)
    return "Japanese" if plan and plan[0] == "Japanese" else "English"


def evergreen_evening(day):
    choices = EVERGREEN_EVENINGS[evening_language(day)]
    marker = "ことばの練習：" if evening_language(day) == "Japanese" else "Language practice: "
    return {key: marker + body for key, body in choices[day.toordinal() % len(choices)].items()}


def reviewed_evening(day, *, today=None, path=None):
    """Return exact vetted copy for this MYT date, or None; never reuse a brief."""
    today = today or datetime.now(TZ).date()
    try:
        calendar = json.loads((path or RELEASE_BRIEFS).read_text(encoding="utf-8"))
        if not isinstance(calendar, dict):
            raise ValueError("not a brief calendar")
        brief = calendar.get(day.isoformat())
        if brief is None:
            return None
        if not isinstance(brief, dict) or set(brief) != {
            "id", "verified_on", "stage", "source", "language", "posts"
        }:
            raise ValueError("invalid brief fields")
        checked = date.fromisoformat(brief["verified_on"])
        if not checked <= min(day, today) or (day - checked).days > MAX_EVIDENCE_AGE_DAYS:
            raise ValueError("stale or future evidence")
        evidence = urlparse(brief["source"])
        if (evidence.scheme != "https" or not evidence.hostname or evidence.username
                or evidence.password or evidence.query or evidence.fragment):
            raise ValueError("use a stable HTTPS evidence reference without credentials")
        if (brief["stage"] not in RELEASE_STAGES or brief["language"] != evening_language(day)
                or not isinstance(brief["id"], str) or not brief["id"].strip()
                or sum(isinstance(item, dict) and item.get("id") == brief["id"]
                       for item in calendar.values()) != 1):
            raise ValueError("unknown stage/language or reused milestone")
        copy = brief["posts"]
        if not isinstance(copy, dict) or any(not isinstance(t, str) or t.count("#") > 1
                                            for t in copy.values()):
            raise ValueError("invalid editorial posts")
        if brief["language"] == "Japanese" and any(
            not any("\u3040" <= ch <= "\u30ff" for ch in t) for t in copy.values()
        ):
            raise ValueError("Japanese editorial posts must contain Japanese")
        return validate(copy.copy(), EVENING_KEYS)
    except (OSError, ValueError, TypeError, AttributeError):
        print(f"{day}: no valid fresh reviewed evening brief; using practice copy.", flush=True)
        return None


def api_json(url, payload, token, timeout=30):
    req = Request(url, data=json.dumps(payload, ensure_ascii=False).encode(), headers={
        "Content-Type": "application/json", "Authorization": f"Bearer {token}",
        "User-Agent": "continuum-kotoba-social-automation/1.0",
    }, method="POST")
    try:
        with urlopen(req, timeout=timeout) as resp:
            return json.load(resp)
    except HTTPError as e:
        raise RuntimeError(f"Service HTTP {e.code}: {e.read(350).decode(errors='replace')}") from e
    except URLError as e:
        raise RuntimeError("Could not connect to remote service") from e

def buffer_query(query, token):
    result = api_json("https://api.buffer.com", {"query": query}, token)
    if result.get("errors"):
        raise RuntimeError(f"Buffer GraphQL error: {str(result['errors'])[:350]}")
    return result.get("data") or {}

def q(value):
    return json.dumps(value, ensure_ascii=False)

def discover_channels(buffer_key):
    orgs = buffer_query("query { account { organizations { id name } } }", buffer_key)["account"]["organizations"]
    matches = {"x": [], "threads": []}
    for org in orgs:
        query = f'query {{ channels(input: {{organizationId: {q(org["id"])}}}) {{ id name service isDisconnected isLocked isQueuePaused }} }}'
        for item in buffer_query(query, buffer_key)["channels"]:
            service = str(item["service"]).lower()
            platform = "x" if service in ("twitter", "x") else "threads" if service == "threads" else None
            if platform:
                item["orgId"] = org["id"]
                matches[platform].append(item)
    selected = {}
    for platform in ("x", "threads"):
        override = os.getenv(f"{platform.upper()}_CHANNEL_ID", "").strip()
        candidates = [c for c in matches[platform] if not override or c["id"] == override]
        if len(candidates) != 1:
            raise RuntimeError(f"Expected exactly one {platform} channel (found {len(candidates)}). Connect the channel in Buffer or set {platform.upper()}_CHANNEL_ID.")
        if any(candidates[0][k] for k in ("isDisconnected", "isLocked", "isQueuePaused")):
            raise RuntimeError(f"{platform} channel is disconnected, locked or paused")
        selected[platform] = candidates[0]
    return selected

def target_datetimes(day):
    return {slot: datetime.combine(day, time(hour, 0), tzinfo=TZ).astimezone(timezone.utc) for slot, hour in SLOTS}

def iso(dt):
    return dt.isoformat(timespec="milliseconds").replace("+00:00", "Z")

def scheduled_slots(buffer_key, channels, day):
    expected = target_datetimes(day)
    found = set()
    for org in set(c["orgId"] for c in channels.values()):
        ids = [c["id"] for c in channels.values() if c["orgId"] == org]
        start = min(expected.values()) - timedelta(minutes=1)
        end = max(expected.values()) + timedelta(minutes=1)
        query = ("query { posts(input: {organizationId: " + q(org) + ", "
                 + "filter: {status: [scheduled, sent], channelIds: " + q(ids)
                 + ", dueAt: {start: " + q(iso(start)) + ", end: " + q(iso(end))
                 + "}}}) { edges { node { id dueAt channelId } } } }")
        data = buffer_query(query, buffer_key)
        for edge in data["posts"]["edges"]:
            node = edge["node"]
            due = datetime.fromisoformat(node["dueAt"].replace("Z", "+00:00"))
            for platform, channel in channels.items():
                if node["channelId"] == channel["id"]:
                    for slot, date in expected.items():
                        if abs((due - date).total_seconds()) < 60:
                            found.add((platform, slot))
    return found

def content_schema(keys=KEYS):
    return {
        "type": "object",
        "properties": {k: {"type": "string"} for k in keys},
        "required": list(keys),
        "additionalProperties": False,
    }

def extract_response_text(result):
    parts = [item.get("text", "") for output in result.get("output", [])
             for item in output.get("content", []) if item.get("type") == "output_text"]
    if not parts:
        raise RuntimeError("AI returned no text")
    return "".join(parts)

def parse_posts(response, keys):
    """Treat malformed model output as invalid copy, not as a network/auth failure."""
    return validate(json.loads(extract_response_text(response)), keys)


# Curated native-language travel tips keep the synchronized rotation intact if
# model localization violates the length guard. Never truncate model prose.
LOCALIZED_TRAVEL_FALLBACK = {
    "Portuguese": {
        "x_morning": "No Japão, すみません (sumimasen) ajuda a chamar a atenção de alguém com educação. Experimente antes de pedir informações.",
        "threads_morning": "Vai viajar ao Japão? Diga すみません (sumimasen) antes de pedir uma informação ou chamar um atendente. Em que situação você usaria essa expressão?",
    },
    "Spanish": {
        "x_morning": "En Japón, すみません (sumimasen) sirve para llamar la atención de alguien con educación antes de hacer una pregunta.",
        "threads_morning": "¿Viajas a Japón? Practica すみません (sumimasen) para dirigirte a alguien antes de pedir información. ¿En qué situación la usarías?",
    },
    "French": {
        "x_morning": "Au Japon, すみません (sumimasen) permet d'attirer poliment l'attention de quelqu'un avant de poser une question.",
        "threads_morning": "Vous voyagez au Japon ? Essayez すみません (sumimasen) pour aborder quelqu'un poliment avant de demander un renseignement. Où utiliseriez-vous cette expression ?",
    },
    "Simplified Chinese": {
        "x_morning": "去日本旅行时，想礼貌地引起别人的注意，可以先说「すみません」（sumimasen），相当于“不好意思”。",
        "threads_morning": "在日本问路或向店员求助之前，可以先说「すみません」（sumimasen），意思是“不好意思、打扰一下”。你会在哪种旅行场景用到这个表达？",
    },
}


def morning_afternoon_fallback():
    """Known-safe English travel and speaking-practice copy, without claims or URLs."""
    return {key: value for key, value in demo_posts().items() if key not in EVENING_KEYS}


def generate(day, *, today=None):
    key = os.environ["OPENAI_API_KEY"]
    launch = first_day(day)
    keys = FIRST_DAY_TIP_KEYS if launch else tuple(k for k in KEYS if k not in EVENING_KEYS)
    topic = "how to ask for receipts in Japan" if launch else TOPICS[(day.toordinal() - 1) % len(TOPICS)]
    guidance = f"""Create {len(keys)} ORIGINAL posts for Continuum × Kotoba for {day.isoformat()}, focused on {topic}.
Audience: adults worldwide; English main language, Japanese examples with accurate translation when useful.
Brand truth: Kotoba is already launched and offers practical Japanese for travelers.
Do not discuss Continuum project status, progress, features, launch dates or release claims.
This scheduled feed is evergreen: do not use current trends, trending topics or hashtags,
news hooks, made-up statistics, false service claims, or misleading statements.
Aim for 100-190 characters on X and 150-280 on Threads, never above 235 or 365 respectively. No URLs; at most one hashtag.
Write distinct messages for each network and slot. Use friendly, natural English.
"""
    if launch:
        guidance += """LAUNCH DAY: X and Threads FIRST MORNING posts are fixed brand
introductions and do not need AI generation. Generate ONLY four remaining posts
(x_afternoon, threads_afternoon, x_evening, threads_evening), ALL about asking for
receipts in Japan. Make every one practically useful and distinct: e.g.
レシートをください (Please give me the receipt) vs 領収書をください
(Please give me a formal receipt), polite requests or common register situations.
Give accurate Japanese and English; avoid claiming every shop has the same policy.
No generic language tips, product pitches, or development updates in these four.
"""
    else:
        guidance += """Morning: a practical Japanese travel mini-lesson.
Afternoon: an engaging language-learning insight or thoughtful question.
Do not generate evening posts; verified updates and evergreen evening practice
are handled separately. Keep the usual morning and afternoon editorial purpose.
"""
    guidance += "Output ONLY a JSON object with these keys: " + ", ".join(keys)
    payload = {
        "model": (os.getenv("OPENAI_MODEL") or "gpt-4.1-mini"),
        "instructions": "You are a careful social-media editor for a global educational startup. Follow user-provided brand facts strictly. Return JSON conforming to the schema.",
        "input": guidance,
        "text": {"format": {"type": "json_schema", "name": "social_posts", "strict": True, "schema": content_schema(keys)}},
    }
    response = api_json("https://api.openai.com/v1/responses", payload, key, timeout=70)
    try:
        posts = parse_posts(response, keys)
    except (ValueError, TypeError, RuntimeError, AttributeError):
        if launch:
            raise  # Preserve the historical approved introductory batch policy.
        print("Invalid generated copy; using curated morning/afternoon practice copy.", flush=True)
        posts = validate(morning_afternoon_fallback(), keys)
    if launch:
        posts.update(FIRST_DAY_INTROS)
        print("First launch day: two welcome posts + four receipt tips.", flush=True)
    else:
        posts = localize_pair(day, posts, key)
        evening = reviewed_evening(day, today=today) or evergreen_evening(day)
        # A duplicate between editorial copy and AI text must not block other slots.
        if any(t.casefold() in {v.casefold() for v in posts.values()} for t in evening.values()):
            evening = evergreen_evening(day)
        posts.update(evening)
    return validate(posts)

def localize_pair(day, posts, key):
    """Replace exactly one English post per network with the same target language."""
    plan = multilingual_plan(day)
    if plan is None or plan[0] == "Japanese":
        # The Japanese pair is in the evening and is always exact reviewed copy
        # or a native Japanese practice prompt. Do not send either to the model.
        return posts
    language, keys = plan
    source_posts = {k: posts[k] for k in keys}
    print(f"Day's synchronized multilingual language: {language} ({keys[0]}, {keys[1]})", flush=True)
    special = (
        "Translate/adapt the practical travel-Japanese teaching post into natural, "
        f"fluent {language} for speakers of that language who are learning Japanese. "
        "Keep the Japanese phrase as an example, but explain its meaning and context "
        f"ENTIRELY in {language}, not English. This is for non-Japanese learners."
    )
    instructions = f"""Adapt the two social posts for {day.isoformat()} into {language}.
Language must be IDENTICAL across X and Threads, but do not copy the posts verbatim.
{special}
For both posts: write a real native-sounding {language} post, not a bilingual paragraph,
not an English translation, and not a list of different languages. Keep the intended
topic, project names and accurate facts; do not invent product or feature claims. Return exactly the two requested JSON keys.
Aim for 90-180 Unicode characters on X and 120-260 on Threads; absolute limits 235 and 365, respectively. Minimum 30 characters.
No URLs, and no more than one hashtag per post.
Original posts to adapt:
{json.dumps(source_posts, ensure_ascii=False)}"""
    payload = {
        "model": (os.getenv("OPENAI_MODEL") or "gpt-4.1-mini"),
        "instructions": "Expert multilingual localization editor for a global learning platform. Use only the requested target language for each post; no unsupported claims. Produce valid JSON only.",
        "input": instructions,
        "text": {"format": {"type": "json_schema", "name": "localized_social_posts",
                            "strict": True, "schema": content_schema(keys)}},
    }
    result = api_json("https://api.openai.com/v1/responses", payload, key, timeout=70)
    try:
        localized = parse_posts(result, keys)
        if any(localized[k].casefold() == posts[k].casefold() for k in keys):
            raise ValueError("AI returned an unchanged English post instead of a localization")
        if language == "Simplified Chinese" and any(
            not any("\u4e00" <= ch <= "\u9fff" for ch in localized[k])
            for k in keys
        ):
            raise ValueError("Chinese localization contains no Han characters")
        return validate({**posts, **localized}, tuple(posts))
    except (ValueError, TypeError, RuntimeError, AttributeError):
        print(f"Invalid {language} localization; using curated native-language travel tips.", flush=True)
        fallback = validate(dict(LOCALIZED_TRAVEL_FALLBACK[language]), keys)
        return validate({**posts, **fallback}, tuple(posts))


def validate(posts, keys=KEYS):
    if set(posts) != set(keys):
        raise ValueError("AI output missing required posts")
    all_text = []
    for key in keys:
        txt = posts[key].strip()
        limit = 235 if key.startswith("x_") else 365
        if not 30 <= len(txt) <= limit:
            raise ValueError(f"Invalid content length for {key}: {len(txt)}")
        if "http://" in txt.lower() or "https://" in txt.lower():
            raise ValueError(f"AI inserted unverified URL into {key}")
        if txt.lower() in all_text:
            raise ValueError("AI generated identical posts")
        all_text.append(txt.lower())
        posts[key] = txt
    return posts

def normalized_url(name):
    url = os.getenv(name, "").strip()
    if not url:
        return ""
    parsed = urlparse(url)
    if parsed.scheme != "https" or not parsed.netloc or parsed.username or parsed.password:
        raise ValueError(f"{name} must be a valid HTTPS URL")
    return url

def with_link(text, platform, slot, day):
    if first_day(day) or slot == "evening":
        return text  # Evening copy stays exactly as reviewed or as the identified fallback.
    plan = multilingual_plan(day)
    if plan and (platform + "_" + slot) in plan[1]:
        return text  # Keep a multilingual post fully in its selected language.
    if day.toordinal() % 4 != 0 or slot != "morning":
        return text
    url = normalized_url("KOTOBA_URL")
    if not url:
        return text
    new_text = text + "\n" + url
    if platform == "x" and len(text) + 25 > 280:
        return text
    if platform == "threads" and len(new_text) > 500:
        return text
    return new_text

def schedule(buffer_key, channel_id, text, when, image_urls=None):
    """Schedule text or an existing four-image Instagram vlog on X/Threads."""
    if image_urls and len(image_urls) != 4:
        raise ValueError("Shared vlog must contain exactly four images")
    assets = (", assets: [" + ", ".join("{image: {url: " + q(url) + "}}"
                                      for url in image_urls) + "]") if image_urls else ""
    query = f'''mutation {{ createPost(input: {{text: {q(text)}, channelId: {q(channel_id)},
        schedulingType: automatic, mode: customScheduled, dueAt: {q(iso(when))},
        aiAssisted: true{assets}}}) {{
          ... on PostActionSuccess {{ post {{ id dueAt assets {{ id mimeType }} }} }}
          ... on MutationError {{ message }}
        }} }}'''
    result = buffer_query(query, buffer_key)["createPost"]
    post = result.get("post")
    if not post:
        raise RuntimeError(f"Buffer refused scheduled post: {result.get('message', 'unknown error')}")
    if image_urls and len(post.get("assets") or []) != 4:
        raise RuntimeError("Buffer did not confirm all four reused vlog images")
    return post["id"]

def demo_posts():
    return {
      "x_morning": "In Japan, a simple 'Sumimasen' (すみません) can help you politely get someone's attention. A small phrase, a smoother trip. 🇯🇵",
      "threads_morning": "One useful travel word in Japanese: すみません (sumimasen). You can use it to get someone's attention politely. What Japanese travel situation would you like to practice?",
      "x_afternoon": "A few minutes of speaking practice can be more meaningful than memorizing a long word list. Which phrase would you actually use today?",
      "threads_afternoon": "Try this today: pick one practical phrase and say it out loud in a real-world scenario. Not just memorization—rehearsal. What's one phrase you wish you knew in another language?",
      **EVERGREEN_EVENINGS["English"][0],
    }

LOOKAHEAD_DAYS = 2
MIN_SCHEDULING_LEAD = timedelta(minutes=10)


def posting_dates(today, explicit_date=None, dry_run=False):
    """Normal runs check today plus two future dates; manual preview stays one day."""
    if explicit_date:
        return (explicit_date,)
    if dry_run:
        return (today + timedelta(days=1),)
    return tuple(today + timedelta(days=offset) for offset in range(LOOKAHEAD_DAYS + 1))


def missing_future_slots(day, already, now):
    """Never create duplicates or try to schedule a slot that has already passed."""
    due = target_datetimes(day)
    return {
        (platform, slot)
        for platform in ("x", "threads")
        for slot, _ in SLOTS
        if (platform, slot) not in already
        and due[slot] > now + MIN_SCHEDULING_LEAD
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--demo", action="store_true", help="Preview examples without API keys or side effects")
    parser.add_argument("--dry-run", action="store_true", help="Generate AI content but do not schedule")
    parser.add_argument("--date", help="Target date in Malaysia YYYY-MM-DD; default: rolling recovery window")
    args = parser.parse_args()
    today = datetime.now(TZ).date()
    explicit_date = date.fromisoformat(args.date) if args.date else None
    targets = posting_dates(today, explicit_date, dry_run=args.dry_run)
    start = date.fromisoformat(os.getenv("CAMPAIGN_START", "2026-10-18"))
    end = date.fromisoformat(os.getenv("CAMPAIGN_END", "2026-11-16"))
    targets = tuple(day for day in targets if start <= day <= end)
    if not targets:
        print(f"No action: target dates outside pilot campaign {start} to {end}")
        return
    if args.demo:
        for target in targets:
            print(json.dumps({"date": str(target), "sample": demo_posts()}, indent=2, ensure_ascii=False))
        return
    if not args.dry_run and os.getenv("SOCIAL_AUTOPUBLISH_ENABLED", "").lower() != "true":
        print("Autopublish disabled. Set SOCIAL_AUTOPUBLISH_ENABLED=true after reviewing preview.")
        return

    buffer_key = os.environ["BUFFER_API_KEY"]
    print("Step 1/3: Discovering connected Buffer channels...", flush=True)
    channels = discover_channels(buffer_key)
    from social_automation.strategy import vlog_assets_for, vlog_caption_for
    print("Step 2/3: Checking Buffer for missing future slots...", flush=True)
    created = 0
    for target in targets:
        print(f"Checking {target} (Malaysia date)...", flush=True)
        already = scheduled_slots(buffer_key, channels, target)
        needed = missing_future_slots(target, already, datetime.now(timezone.utc))
        if not needed:
            print(f"{target}: all future slots covered (or already passed); nothing to do.", flush=True)
            continue
        print(f"Step 3/3: Generating {target} content for {len(needed)} missing slots...", flush=True)
        # Only dated, reviewed release briefs qualify as development progress.
        posts = generate(target, today=today)
        times = target_datetimes(target)
        vlog_urls = (vlog_assets_for(target)
                     if any(slot == "afternoon" for _, slot in needed) else None)
        if vlog_urls:
            print(f"{target}: reusing 4 Instagram vlog photos in X/Threads afternoon slots", flush=True)
        for platform, slot in sorted(needed):
            shared_images = vlog_urls if slot == "afternoon" else None
            body = (vlog_caption_for(platform, target, shared_images) if shared_images else
                    with_link(posts[f"{platform}_{slot}"], platform, slot, target))
            print(f"{target} {platform} {slot}: {body}", flush=True)
            if not args.dry_run:
                post_id = schedule(buffer_key, channels[platform]["id"], body, times[slot], shared_images)
                print(f"Scheduled: {platform} {slot}, Buffer post {post_id}", flush=True)
                created += 1
    if args.dry_run:
        print("Dry run complete. Nothing was published or scheduled.")
    else:
        print(f"Recovery check complete. {created} missing Buffer posts scheduled.", flush=True)


if __name__ == "__main__":
    try:
        main()
    except (ValueError, KeyError, RuntimeError, HTTPError, URLError) as exc:
        print(f"Automation failed safely: {exc}", file=sys.stderr)
        sys.exit(1)


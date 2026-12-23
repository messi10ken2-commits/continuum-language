"""Photo-style language-learning vlog carousels for Instagram via Buffer.

Generates one fictional 2x2 photo journal with GPT Image, creates four
Instagram-ready JPEG cards with accurate text overlays, stores them on the
public instagram-media GitHub branch, and schedules as one Buffer carousel.
"""
import base64, io, json, os, time
from datetime import date
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from social_automation.instagram_poster import (
    ASSET_BRANCH, buffer_query, due_at, exists_in_buffer, gh_request,
    instagram_channel, iso, q,
)

# The first carousel is after the currently scheduled Instagram posts.
VLOG_FIRST_DATE = date(2026, 11, 9)
VLOG_SPACING_DAYS = 7
# Give the format its own asset key so a v1 image can never be paired with a v2 caption.
VLOG_ASSET_VERSION = "mission-v2"
MISSION_ROTATION_START = date(2026, 12, 14)

MISSIONS = (
    {
        "title": "TOKYO AFTER DARK",
        "hook": "One night. Three chances to speak Japanese.",
        "steps": (
            ("01 / GET YOUR BEARINGS", "Ask where the station is"),
            ("02 / ORDER TO GO", "Order one thing without pointing"),
            ("03 / ASK FOR HELP", "Find out which platform you need"),
        ),
        "photos": (
            "Hero cover: at blue hour on a rain-glossed Tokyo side street, "
            "wide low-angle shot, vivid reflections, the learner deciding where to go",
            "The learner asks a local for directions at a small neighborhood crossing",
            "Close candid shot: the learner speaks with a clerk at a warm takeaway counter",
            "At the station, the learner speaks with an attendant beside a platform entrance",
        ),
        "lines": (
            "駅はどこですか？ (Eki wa doko desu ka?) — Where’s the station?",
            "おにぎりを一つください。 (Onigiri o hitotsu kudasai.) — One onigiri, please.",
            "何番線ですか？ (Nanbansen desu ka?) — Which platform is it?",
        ),
        "question": "Which mission would you try first: directions, food or the train?",
        "tags": "#LearnJapanese #TravelJapanese #StudyVlog",
    },
    {
        "title": "THE MARKET TEST",
        "hook": "Three short phrases for a Brazilian street market.",
        "steps": (
            ("01 / CHECK THE PRICE", "Ask before reaching for your wallet"),
            ("02 / TRY SOMETHING NEW", "Ask for a little taste"),
            ("03 / MAKE THE ORDER", "Ask for half a kilo"),
        ),
        "photos": (
            "Hero cover: bright Brazilian feira, red and yellow canvas stalls, "
            "learner approaching a colorful fruit stall in a candid wide shot",
            "Learner talks to the fruit vendor beside crates of mangoes",
            "Vendor offers a small piece of fruit; candid close-up of the exchange",
            "Learner places an order while the vendor weighs fruit on a scale",
        ),
        "lines": (
            "Quanto custa? — How much does it cost?",
            "Posso provar? — Can I try it?",
            "Me vê meio quilo, por favor? — Can I get half a kilo, please?",
        ),
        "question": "What would you buy at your first feira?",
        "tags": "#BrazilianPortuguese #PortuguesePractice #StudyVlog",
    },
    {
        "title": "ONE TABLE LEFT",
        "hook": "A busy Madrid café. Can you order in Spanish?",
        "steps": (
            ("01 / FIND A SEAT", "Ask if the table is free"),
            ("02 / ORDER A COFFEE", "Keep it short and natural"),
            ("03 / GET THE BILL", "Ask without switching languages"),
        ),
        "photos": (
            "Hero cover: cinematic view through a busy Madrid café window, "
            "warm amber interior, learner notices the last empty chair",
            "The learner asks the server about the last table",
            "At the counter, the learner orders a coffee; espresso machine in the background",
            "At the table, the learner signals politely and asks the server for the bill",
        ),
        "lines": (
            "¿Está libre esta mesa? — Is this table free?",
            "Un café con leche, por favor. — A coffee with milk, please.",
            "¿Me trae la cuenta, por favor? — Could you bring me the bill, please?",
        ),
        "question": "What’s your go-to coffee order? Try writing it in Spanish.",
        "tags": "#LearnSpanish #SpanishPractice #StudyVlog",
    },
    {
        "title": "MISSED YOUR TRAIN?",
        "hook": "Three English phrases when travel goes off script.",
        "steps": (
            ("01 / OWN THE MIX-UP", "Tell staff you missed your train"),
            ("02 / FIND PLAN B", "Ask about the next departure"),
            ("03 / CHECK YOUR TICKET", "Find out if you can still use it"),
        ),
        "photos": (
            "Hero cover: moody busy London railway station, the learner has just missed "
            "a train, departing carriages and moving travelers behind, motion blur and sunlight",
            "The traveler talks to staff at a glass service desk",
            "The traveler and staff member look toward the concourse departure board",
            "Natural close-up of the learner holding a plain ticket while speaking to staff",
        ),
        "lines": (
            "I missed my train. — Start with what happened.",
            "When’s the next one? — Ask for the simplest alternative.",
            "Can I still use this ticket? — Check before paying again.",
        ),
        "question": "What travel situation do you most want to practise in English?",
        "tags": "#EnglishPractice #TravelEnglish #StudyVlog",
    },
)


def mission_for_day(day):
    week = (day - MISSION_ROTATION_START).days // VLOG_SPACING_DAYS
    return MISSIONS[week % len(MISSIONS)]


def slide_steps(day):
    mission = mission_for_day(day)
    return ((mission["title"], mission["hook"]), *mission["steps"])


def is_vlog_day(day):
    return day >= VLOG_FIRST_DATE and (day - VLOG_FIRST_DATE).days % VLOG_SPACING_DAYS == 0


def media_paths(day, version=VLOG_ASSET_VERSION):
    suffix = f"-{version}" if version else ""
    return [f"assets/instagram/{day.isoformat()}-vlog{suffix}-{n}.jpg" for n in range(1, 5)]


def media_urls(day, version=VLOG_ASSET_VERSION):
    repo = os.environ["GITHUB_REPOSITORY"]
    return [f"https://raw.githubusercontent.com/{repo}/{ASSET_BRANCH}/{path}" for path in media_paths(day, version)]


def media_all_hosted(day):
    token = os.environ["GITHUB_TOKEN"]
    return all(gh_request(f"contents/{path}?ref={ASSET_BRANCH}", token) for path in media_paths(day))


def collage_prompt(day):
    mission = mission_for_day(day)
    scenes = "\n".join(f"Photo {panel}: {scene}." for panel, scene in zip(
        ("A, top left", "B, top right", "C, bottom left", "D, bottom right"),
        mission["photos"],
    ))
    return f"""Create ONE photorealistic 2-by-2 contact sheet of four equal rectangular panels.
Exact edge-to-edge quadrants, crisp straight boundaries, no gaps or gutters.
Follow one consistently recognizable fictional adult learner across all four scenes.
Make the first panel immediately legible as a dramatic scene with a real decision.
Compose the main subject in the central 70% of each panel with clear breathing space
at top and bottom for our separate typesetting. Show real people speaking face-to-face,
not phones, home-study stock photos, or people smiling directly at the camera.
Editorial travel photography, 35mm grain, tactile setting, expressive gestures,
deliberate cinematic contrast and a distinct palette for the location.
Do not render legible words, subtitles, app UI, game UI, recognizable characters,
logos, brand marks, or existing game artwork. This is an original fictional vignette.
{scenes}"""


DEFAULT_IMAGE_MODEL = "gpt-image-2.6-flare"


def make_collage_photo(day):
    """One paid generation per four-image carousel. Fail safely on API errors."""
    key = os.environ["OPENAI_API_KEY"]
    model = os.getenv("INSTAGRAM_IMAGE_MODEL", "").strip() or DEFAULT_IMAGE_MODEL
    if model.lower() == "gpt-image-1-mini":
        model = DEFAULT_IMAGE_MODEL
    prompt = collage_prompt(day)
    payload = {
        "model": model,
        "prompt": prompt,
        "size": "1024x1536",
        "quality": os.getenv("INSTAGRAM_IMAGE_QUALITY") or "medium",
        "output_format": "jpeg",
        "output_compression": 82,
        "n": 1,
    }
    req = Request("https://api.openai.com/v1/images/generations",
                  data=json.dumps(payload).encode("utf-8"),
                  headers={"Authorization": "Bearer " + key,
                           "Content-Type": "application/json"},
                  method="POST")
    try:
        with urlopen(req, timeout=210) as resp:
            data = json.load(resp)
    except HTTPError as exc:
        # Report the failing stage without exposing response bodies or credentials.
        raise RuntimeError(f"Instagram collage generation failed at OpenAI Images (HTTP {exc.code})") from None
    content = data.get("data") or []
    if not content or not content[0].get("b64_json"):
        raise RuntimeError("Image generation did not return image bytes")
    raw = base64.b64decode(content[0]["b64_json"], validate=True)
    if len(raw) < 10_000:
        raise RuntimeError("Generated image was suspiciously small")
    return raw


def make_slides(photo_bytes, day):
    """Render legible editorial captions in Pillow, no AI-generated text."""
    from PIL import Image, ImageDraw, ImageFont, ImageOps
    original = Image.open(io.BytesIO(photo_bytes)).convert("RGB")
    w, h = original.size
    if w < 800 or h < 1100:
        raise RuntimeError(f"Invalid photo-collage dimensions {original.size}")
    font_path = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
    regular_path = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
    images = []
    for i, (headline, subhead) in enumerate(slide_steps(day)):
        col, row = i % 2, i // 2
        panel = original.crop((col * w // 2, row * h // 2,
                               (col + 1) * w // 2, (row + 1) * h // 2))
        panel = ImageOps.fit(panel, (1080, 1350), method=Image.Resampling.LANCZOS)
        overlay = Image.new("RGBA", panel.size, (0, 0, 0, 0))
        draw = ImageDraw.Draw(overlay)
        # A transparent gradient keeps the photo visible, unlike the old opaque header.
        for y in range(350):
            draw.line((0, y, 1079, y), fill=(6, 18, 34, int(224 * (1 - y / 350) ** 1.4)))
        for y in range(1120, 1350):
            draw.line((0, y, 1079, y), fill=(6, 18, 34, int(216 * ((y - 1120) / 230))))
        small = ImageFont.truetype(regular_path, 36)
        foot = ImageFont.truetype(font_path, 30)
        kick = ImageFont.truetype(font_path, 26)
        for size in range(84 if i == 0 else 60, 39, -2):
            title = ImageFont.truetype(font_path, size)
            if draw.textlength(headline, font=title) <= 930:
                break
        draw.text((76, 54), "CONTINUUM WORLD / FIELD NOTES", font=kick, fill="#81E8E4")
        draw.text((76, 99), headline, font=title, fill="#FFFFFF", stroke_width=1,
                  stroke_fill="#09182F")
        # Wrap to stay clear of edges and not rely on generated text.
        words, lines, acc = subhead.split(), [], ""
        for word in words:
            test = (acc + " " + word).strip()
            if draw.textbbox((0,0),test,font=small)[2] > 890 and acc:
                lines.append(acc);acc=word
            else:acc=test
        if acc:lines.append(acc)
        if len(lines)>2:raise RuntimeError("Slide subheading too long")
        for j,line in enumerate(lines):
            draw.text((78, 202 + j * 44), line, font=small, fill="#FFFFFF", stroke_width=1,
                      stroke_fill="#09182F")
        draw.text((78, 1240), "Continuum × Kotoba", font=foot, fill="#FFFFFF")
        draw.text((948, 1237), f"{i+1}/4", font=foot, fill="#FFD572")
        finished = Image.alpha_composite(panel.convert("RGBA"),overlay).convert("RGB")
        output = io.BytesIO()
        finished.save(output,format="JPEG",quality=88,optimize=True,subsampling=0)
        images.append(output.getvalue())
    return images


def host_photo_carousel(day, slides):
    token=os.environ["GITHUB_TOKEN"]
    paths=media_paths(day)
    if len(slides)!=4:
        raise ValueError("Carousel requires exactly four images")
    for path,blob in zip(paths,slides):
        if gh_request(f"contents/{path}?ref={ASSET_BRANCH}",token):
            continue
        if not (blob[:3]==b"\xff\xd8\xff"):
            raise RuntimeError("Invalid JPEG content")
        gh_request("contents/"+path,token,
                   {"message":"Add four-scene language-learning vlog "+day.isoformat(),
                    "content":base64.b64encode(blob).decode("ascii"),
                    "branch":ASSET_BRANCH},"PUT")
    urls=media_urls(day)
    for url in urls:
        ready=False
        for attempt in range(20):
            try:
                with urlopen(Request(url,headers={"User-Agent":"continuum-ig-carousel"}),timeout=15) as resp:
                    ready=resp.status==200 and resp.read(3)==b"\xff\xd8\xff"
                    if ready:break
            except (HTTPError,URLError,TimeoutError):pass
            time.sleep(4)
        if not ready:raise RuntimeError("Public JPEG not yet ready: "+url)
    return urls


def vlog_caption(day):
    mission = mission_for_day(day)
    missions = "\n".join(f"{i}️⃣ {line}" for i, line in enumerate(mission["lines"], 1))
    return (f"{mission['hook']}\n\n"
            f"Continuum World field notes: {mission['title'].title()}\n\n"
            f"{missions}\n\n"
            f"{mission['question']}\n\n"
            "Fictional practice scenes from Continuum × Kotoba. "
            "Illustrative visuals, not app screenshots.\n"
            f"#LanguageLearning {mission['tags']} #Continuum")


def schedule_carousel(token, channel, day, urls, caption):
    if len(urls)!=4:
        raise ValueError("A four-image carousel is required")
    assets=", ".join("{image: {url: "+q(url)+"}}" for url in urls)
    mutation=("mutation { createPost(input: {text: "+q(caption)
              +", channelId: "+q(channel["id"])
              +", schedulingType: automatic, mode: customScheduled, dueAt: "+q(iso(due_at(day)))
              +", assets: ["+assets+"]"
              +", metadata: {instagram: {type: post, shouldShareToFeed: true}}, aiAssisted: true"
              +"}) { ... on PostActionSuccess { post { id dueAt assets { id mimeType } } }"
              +" ... on MutationError { message } } }")
    outcome=buffer_query(mutation,token)["createPost"]
    post=outcome.get("post")
    if not post or len(post.get("assets") or [])!=4:
        raise RuntimeError("Buffer did not confirm all FOUR carousel images: "
                           +str(outcome.get("message",outcome)))
    return post["id"]


def produce_and_schedule(day, token=None, channel=None):
    if not is_vlog_day(day):
        raise ValueError("Outside vlog Mondays")
    token=token or os.environ["BUFFER_API_KEY"]
    channel=channel or instagram_channel(token)
    due=due_at(day)
    if exists_in_buffer(token,channel,due):
        print(f"{day}: Existing Instagram post retained; no replacement",flush=True)
        return None
    if media_all_hosted(day):
        urls=media_urls(day)
    else:
        photo=make_collage_photo(day)
        slides=make_slides(photo, day)
        urls=host_photo_carousel(day,slides)
    pid=schedule_carousel(token,channel,day,urls,vlog_caption(day))
    print(f"{day}: four-image lifestyle carousel scheduled in Buffer: {pid}",flush=True)
    return pid

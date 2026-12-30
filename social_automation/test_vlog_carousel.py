import io, json, os, unittest
from datetime import date, timedelta
from unittest.mock import patch
from urllib.error import HTTPError

from social_automation.vlog_carousel import (
    VLOG_FIRST_DATE, is_vlog_day, media_paths, make_slides,
    vlog_caption, schedule_carousel, produce_and_schedule, media_urls,
    MISSION_ROTATION_START, mission_for_day, collage_prompt, make_collage_photo, slide_steps,
)

class TestVlogCarousel(unittest.TestCase):
    def test_monday_and_fixed_start(self):
        self.assertTrue(is_vlog_day(date(2026,11,9)))
        self.assertTrue(is_vlog_day(date(2026,11,16)))
        self.assertFalse(is_vlog_day(date(2026,11,2)))
        self.assertFalse(is_vlog_day(date(2026,11,11)))
        self.assertEqual(len(media_paths(date(2026,11,9))),4)

    def test_create_four_real_jpegs_with_fictional_label(self):
        try:
            from PIL import Image
        except ImportError:
            self.skipTest('Pillow installed in Instagram job, not required for text-only social tests')
        im=Image.new("RGB",(1024,1536),(40,90,110))
        b=io.BytesIO()
        im.save(b,format="JPEG")
        for week in range(4):
            with self.subTest(week=week):
                day = MISSION_ROTATION_START + timedelta(weeks=week)
                result = make_slides(b.getvalue(), day)
                self.assertEqual(len(result), 4)
                for item in result:
                    self.assertTrue(item.startswith(b"\xff\xd8\xff"))
                    with Image.open(io.BytesIO(item)) as pic:
                        self.assertEqual(pic.size, (1080, 1350))

    def test_photo_and_caption_tell_the_same_story(self):
        for week, (headline, phrase) in enumerate((
            ("TOKYO AFTER DARK", "駅はどこですか？"),
            ("THE MARKET TEST", "Quanto custa?"),
            ("ONE TABLE LEFT", "¿Está libre esta mesa?"),
            ("MISSED YOUR TRAIN?", "I missed my train."),
        )):
            day = MISSION_ROTATION_START + timedelta(weeks=week)
            mission = mission_for_day(day)
            caption = vlog_caption(day)
            self.assertEqual(slide_steps(day)[0], (headline, mission["hook"]))
            self.assertTrue(caption.startswith(mission["hook"]))
            self.assertIn(phrase, caption)
            self.assertIn("#LanguageLearning", caption)
            self.assertIn("not app screenshots", caption)
            for photo in mission["photos"]:
                self.assertIn(photo, collage_prompt(day))
        self.assertEqual(
            mission_for_day(MISSION_ROTATION_START + timedelta(weeks=4)),
            mission_for_day(MISSION_ROTATION_START),
        )

    def test_updated_assets_do_not_reuse_legacy_image_names(self):
        day = MISSION_ROTATION_START
        self.assertEqual(len(set(media_paths(day))), 4)
        self.assertTrue(all("-vlog-mission-v2-" in path for path in media_paths(day)))

    @patch.dict(os.environ, {"OPENAI_API_KEY": "fake", "INSTAGRAM_IMAGE_MODEL": "",
                            "INSTAGRAM_IMAGE_QUALITY": ""})
    @patch("social_automation.vlog_carousel.urlopen")
    def test_one_generation_produces_all_four_panels(self, open_url):
        import base64
        image = b"x" * 10000
        body = {"data": [{"b64_json": base64.b64encode(image).decode("ascii")}]}
        open_url.return_value.__enter__.return_value = io.BytesIO(json.dumps(body).encode())
        self.assertEqual(make_collage_photo(MISSION_ROTATION_START), image)
        open_url.assert_called_once()
        payload = json.loads(open_url.call_args.args[0].data)
        self.assertEqual((payload["n"], payload["size"]), (1, "1024x1536"))
        req = open_url.call_args.args[0]
        self.assertEqual(req.full_url, "https://api.openai.com/v1/images/generations")
        self.assertEqual(req.method, "POST")
        self.assertEqual(payload["model"], "gpt-image-2.6-flare")
        self.assertEqual((payload["quality"], payload["output_format"], payload["output_compression"]),
                         ("medium", "jpeg", 82))
        self.assertIn("Tokyo", payload["prompt"])

    @patch.dict(os.environ, {"OPENAI_API_KEY": "fake"})
    @patch("social_automation.vlog_carousel.urlopen")
    def test_model_override_and_retired_alias_migration(self, open_url):
        import base64
        body = {"data": [{"b64_json": base64.b64encode(b"x" * 10000).decode()}]}
        for override, expected in (
            (" gpt-image-1-mini ", "gpt-image-2.6-flare"),
            (" gpt-image-2.6-sunburst ", "gpt-image-2.6-sunburst"),
        ):
            with self.subTest(override=override), patch.dict(os.environ, {"INSTAGRAM_IMAGE_MODEL": override}):
                open_url.return_value.__enter__.return_value = io.BytesIO(json.dumps(body).encode())
                make_collage_photo(MISSION_ROTATION_START)
                self.assertEqual(json.loads(open_url.call_args.args[0].data)["model"], expected)

    @patch.dict(os.environ, {"OPENAI_API_KEY": "fake"})
    @patch("social_automation.vlog_carousel.schedule_carousel")
    @patch("social_automation.vlog_carousel.host_photo_carousel")
    @patch("social_automation.vlog_carousel.media_all_hosted", return_value=False)
    @patch("social_automation.vlog_carousel.exists_in_buffer", return_value=False)
    @patch("social_automation.vlog_carousel.urlopen")
    def test_image_failure_names_stage_and_stops_before_writes(self, open_url, exists, hosted, host, schedule):
        open_url.side_effect = HTTPError("https://api.openai.com/v1/images/generations",
                                        400, "secret provider details", {}, io.BytesIO(b"secret"))
        with self.assertRaisesRegex(RuntimeError, r"OpenAI Images \(HTTP 400\)") as err:
            produce_and_schedule(MISSION_ROTATION_START, "fake", {"id": "ig"})
        self.assertNotIn("secret", str(err.exception))
        open_url.assert_called_once()
        host.assert_not_called()
        schedule.assert_not_called()

    @patch("social_automation.vlog_carousel.buffer_query")
    def test_buffer_carousel_mutation_has_four_assets(self,query):
        query.return_value={"createPost":{"post":{"id":"p1","dueAt":"2026-11-09T11:00:00.000Z",
             "assets":[{"id":str(i),"mimeType":"image/jpeg"} for i in range(4)]}}}
        urls=["https://raw.githubusercontent.com/a/b/instagram-media/x"+str(i)+".jpg" for i in range(4)]
        pid=schedule_carousel("fake",{"id":"ig"},date(2026,11,9),urls,"Hello")
        self.assertEqual(pid,"p1")
        mutation=query.call_args.args[0]
        self.assertEqual(mutation.count("image: {url:"),4)
        self.assertIn("type: post",mutation)
        self.assertIn("schedulingType: automatic",mutation)

    @patch("social_automation.vlog_carousel.buffer_query")
    def test_buffer_rejects_partial_carousel(self,query):
        query.return_value={"createPost":{"post":{"id":"p1","assets":[{"id":"a1"}]}}}
        with self.assertRaises(RuntimeError):
            schedule_carousel("fake",{"id":"ig"},date(2026,11,9),
                              ["https://example.com/"+str(i)+".jpg" for i in range(4)],"caption")

    @patch("social_automation.vlog_carousel.exists_in_buffer",return_value=True)
    def test_existing_post_not_overwritten(self,_):
        pid=produce_and_schedule(date(2026,11,9),"fake",{"id":"ig"})
        self.assertIsNone(pid)

if __name__=="__main__":
    unittest.main()

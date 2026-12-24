import json
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from datetime import date, datetime, timedelta, timezone
from unittest.mock import patch
from social_automation.poster import (KEYS, FIRST_DAY_INTROS, FIRST_DAY_TIP_KEYS,
                                     ROTATION, first_day, multilingual_plan, generate,
                                     target_datetimes, validate, demo_posts,
                                     with_link, content_schema, schedule, scheduled_slots,
                                     discover_channels, posting_dates, missing_future_slots,
                                     EVENING_KEYS, evergreen_evening, reviewed_evening)


def evergreen_ai_outputs():
    return {k: v for k, v in demo_posts().items() if k not in EVENING_KEYS}


class TestPoster(unittest.TestCase):
    def test_reviewed_copy_requires_recent_evidence_and_exact_date(self):
        day = date(2026, 12, 15)
        today = date(2026, 12, 13)
        posts = {
            'x_evening': 'On the web: move between Photo and Illustration with clearer navigation.',
            'threads_evening': 'The web update makes the navigation easier to scan. Have you tried both the Photo and Illustration views?',
        }
        valid = dict(id='web-navigation', verified_on='2026-12-13', stage='live-web',
                     source='https://example.org/evidence/web', language='English', posts=posts)
        with TemporaryDirectory() as tmp:
            path = Path(tmp) / 'briefs.json'
            def put(brief, **other):
                path.write_text(json.dumps({str(day): brief, **other}), encoding='utf-8')
            put(valid)
            self.assertEqual(reviewed_evening(day, today=today, path=path), posts)
            self.assertIsNone(reviewed_evening(day+timedelta(days=1), today=today, path=path))
            put(valid, **{'2026-12-14': valid})
            self.assertIsNone(reviewed_evening(day, today=today, path=path))
            for override in (
                {'verified_on': '2026-12-11'},
                {'verified_on': '2026-12-14'},
                {'source': 'https://example.org/evidence?token=secret'},
                {'stage': 'unverified'},
                {'language': 'Japanese'},
                {'posts': {'x_evening': 'This evening pair is incomplete and never goes out.'}},
                {'posts': {**posts, 'x_evening': posts['x_evening'] + ' HTTPS://example.org'}},
            ):
                with self.subTest(override=override):
                    put({**valid, **override})
                    self.assertIsNone(reviewed_evening(day, today=today, path=path))
            path.write_text('malformed', encoding='utf-8')
            self.assertIsNone(reviewed_evening(day, today=today, path=path))

    @patch('social_automation.poster.reviewed_evening', return_value=None)
    @patch('social_automation.poster.api_json')
    def test_fallback_keeps_all_slots_without_ai_dev_claims(self, mock_api, _review):
        english = evergreen_ai_outputs()
        localized = {
            'x_morning': "Au Japon, すみません permet d'attirer poliment l'attention de quelqu'un. Utile en voyage !",
            'threads_morning': "Au Japon, un mot très pratique est すみません. Vous pouvez l'utiliser pour interpeller quelqu'un poliment.",
        }
        mock_api.side_effect = [
            {'output': [{'content': [{'type': 'output_text',
                                      'text': json.dumps(english, ensure_ascii=False)}]}]},
            {'output': [{'content': [{'type': 'output_text',
                                      'text': json.dumps(localized, ensure_ascii=False)}]}]},
        ]
        day = date(2026, 10, 28)
        with patch.dict('os.environ', {'OPENAI_API_KEY': 'fake', 'INTRO_POST_DATE': '2026-10-19'}):
            result = generate(day)
        first_call = mock_api.call_args_list[0].args[1]
        prompt = first_call['input']
        self.assertNotIn('late-stage', prompt)
        self.assertIn('Do not discuss Continuum project status', prompt)
        self.assertIn('Morning: a practical Japanese travel mini-lesson', prompt)
        self.assertIn('Afternoon: an engaging language-learning insight', prompt)
        self.assertEqual(set(first_call['text']['format']['schema']['required']), set(english))
        self.assertEqual(set(result), set(KEYS))
        self.assertEqual({k: result[k] for k in EVENING_KEYS}, evergreen_evening(day))
        self.assertEqual(result['x_morning'], localized['x_morning'])
        self.assertEqual(result['threads_morning'], localized['threads_morning'])

    def test_launch_intro_is_first_for_each_network(self):
        with patch.dict('os.environ', {'INTRO_POST_DATE': '2026-10-19'}):
            self.assertTrue(first_day(date(2026, 10, 19)))
            self.assertFalse(first_day(date(2026, 10, 20)))
        self.assertEqual(set(FIRST_DAY_INTROS), {'x_morning', 'threads_morning'})
        self.assertIn('Kotoba is live', FIRST_DAY_INTROS['x_morning'])
        self.assertIn('in development', FIRST_DAY_INTROS['threads_morning'])
        self.assertEqual(len(FIRST_DAY_TIP_KEYS), 4)
        self.assertEqual(len(KEYS), 6)
        for key, text in FIRST_DAY_INTROS.items():
            self.assertLessEqual(len(text), 235 if key.startswith('x_') else 365)

    def test_default_recovery_window_and_manual_modes(self):
        day = date(2026, 10, 20)
        self.assertEqual(posting_dates(day),
                         (date(2026, 10, 20), date(2026, 10, 21),
                          date(2026, 10, 22)))
        self.assertEqual(posting_dates(day, dry_run=True),
                         (date(2026, 10, 21),))
        self.assertEqual(posting_dates(day, explicit_date=date(2026, 10, 23)),
                         (date(2026, 10, 23),))

    def test_recovery_skips_past_and_previously_scheduled_slots(self):
        # At 14:23 in Kuala Lumpur the 09:00 slot is already too late.
        now = datetime(2026, 10, 20, 6, 23, tzinfo=timezone.utc)
        needed = missing_future_slots(date(2026, 10, 20),
                                      {('x', 'afternoon')}, now)
        self.assertEqual(needed, {
            ('threads', 'afternoon'),
            ('x', 'evening'),
            ('threads', 'evening'),
        })
        # Posts should not be inserted just a few minutes before publish time.
        close_to_slot = datetime(2026, 10, 20, 6, 55, tzinfo=timezone.utc)
        needed = missing_future_slots(date(2026, 10, 20), set(), close_to_slot)
        self.assertEqual(needed, {('x', 'evening'), ('threads', 'evening')})

    def test_future_dates_are_fully_eligible_for_recovery(self):
        now = datetime(2026, 10, 20, 6, 23, tzinfo=timezone.utc)
        self.assertEqual(missing_future_slots(date(2026, 10, 21), set(), now),
                         {(platform, slot) for platform in ('x', 'threads')
                          for slot in ('morning', 'afternoon', 'evening')})

    @patch('social_automation.poster.api_json')
    def test_launch_generates_only_four_receipt_tips(self, mock_api):
        tips = {k: f"{k} Travel Japanese: レシートをください means 'May I have a receipt, please?'"
                for k in FIRST_DAY_TIP_KEYS}
        mock_api.return_value = {'output': [{'content': [{'type': 'output_text', 'text': json.dumps(tips)}]}]}
        with patch.dict('os.environ', {'OPENAI_API_KEY': 'fake', 'INTRO_POST_DATE': '2026-10-19'}):
            posts = generate(date(2026, 10, 19))
        self.assertEqual(len(posts), 6)
        self.assertEqual(posts['x_morning'], FIRST_DAY_INTROS['x_morning'])
        self.assertEqual(posts['threads_morning'], FIRST_DAY_INTROS['threads_morning'])
        self.assertEqual(set(posts)-set(FIRST_DAY_INTROS), set(FIRST_DAY_TIP_KEYS))
        self.assertIn('ONLY four remaining posts', mock_api.call_args.args[1]['input'])
        self.assertEqual(len(mock_api.call_args.args[1]['text']['format']['schema']['required']), 4)

    def test_first_day_blocks_promo_links(self):
        with patch.dict('os.environ', {'INTRO_POST_DATE': '2026-10-19', 'KOTOBA_URL': 'https://example.org'}):
            self.assertEqual(with_link('hello', 'x', 'morning', date(2026, 10, 19)), 'hello')


    def test_rotates_same_language_across_x_and_threads(self):
        with patch.dict('os.environ', {'INTRO_POST_DATE': '2026-10-19'}):
            self.assertIsNone(multilingual_plan(date(2026, 10, 19)))
            self.assertEqual(ROTATION, ('Japanese', 'Portuguese', 'Spanish',
                                        'French', 'Simplified Chinese'))
            expected = [
                ('Japanese', ('x_evening', 'threads_evening')),
                ('Portuguese', ('x_morning', 'threads_morning')),
                ('Spanish', ('x_morning', 'threads_morning')),
                ('French', ('x_morning', 'threads_morning')),
                ('Simplified Chinese', ('x_morning', 'threads_morning')),
                ('Japanese', ('x_evening', 'threads_evening')),
            ]
            for offset, plan in enumerate(expected):
                self.assertEqual(multilingual_plan(date(2026, 10, 20) +
                                 __import__('datetime').timedelta(days=offset)), plan)

    @patch('social_automation.poster.reviewed_evening')
    @patch('social_automation.poster.api_json')
    def test_japanese_evening_is_exact_editorial_copy_or_practice(self, mock_api, review):
        copy = {
            'x_evening': 'ウェブ版で、PhotoとIllustrationを切り替えるときの案内を見直しました。学習メニューを探しやすくしています。',
            'threads_evening': 'ウェブ版の案内を整理しました。PhotoとIllustration、それぞれの学習先を選びやすくなっています。',
        }
        evergreen = evergreen_ai_outputs()
        mock_api.return_value = {'output': [{'content': [{'type': 'output_text',
                                                          'text': json.dumps(evergreen)}]}]}
        day = date(2026, 10, 20)
        with patch.dict('os.environ', {'OPENAI_API_KEY': 'fake', 'INTRO_POST_DATE': '2026-10-19'}):
            review.return_value = copy
            result = generate(day)
            self.assertEqual(mock_api.call_count, 1)
            self.assertEqual(result, {**evergreen, **copy})
            self.assertNotIn(copy['x_evening'], mock_api.call_args.args[1]['input'])
            self.assertNotIn(copy['threads_evening'], mock_api.call_args.args[1]['input'])
            review.return_value = None
            self.assertEqual(generate(day), {**evergreen, **evergreen_evening(day)})
            self.assertEqual(mock_api.call_count, 2)

    @patch('social_automation.poster.api_json')
    def test_portuguese_pair_only(self, mock_api):
        english = evergreen_ai_outputs()
        localized = {
            'x_morning': 'Em japonês, すみません serve para chamar a atenção de alguém com educação. Uma frase útil para viajar.',
            'threads_morning': 'Vai viajar ao Japão? Experimente dizer すみません (sumimasen) para chamar alguém de forma educada. Onde usaria essa expressão?',
        }
        mock_api.side_effect = [
            {'output': [{'content': [{'type': 'output_text', 'text': json.dumps(english, ensure_ascii=False)}]}]},
            {'output': [{'content': [{'type': 'output_text', 'text': json.dumps(localized, ensure_ascii=False)}]}]},
        ]
        with patch.dict('os.environ', {'OPENAI_API_KEY': 'fake', 'INTRO_POST_DATE': '2026-10-19'}):
            result = generate(date(2026, 10, 21))
        self.assertEqual(result['x_morning'], localized['x_morning'])
        self.assertEqual(result['threads_morning'], localized['threads_morning'])
        day = date(2026, 10, 21)
        self.assertEqual({k: result[k] for k in EVENING_KEYS}, evergreen_evening(day))
        self.assertEqual(mock_api.call_args.args[1]['text']['format']['schema']['required'],
                         ['x_morning', 'threads_morning'])

    @patch('social_automation.poster.api_json')
    def test_launch_day_still_has_intros_and_one_api_call(self, mock_api):
        tips = {k: f'{k} レシートをください means May I have a receipt, please in Japanese'
                for k in FIRST_DAY_TIP_KEYS}
        mock_api.return_value = {'output': [{'content': [{'type': 'output_text',
                                                        'text': json.dumps(tips, ensure_ascii=False)}]}]}
        with patch.dict('os.environ', {'OPENAI_API_KEY': 'fake', 'INTRO_POST_DATE': '2026-10-19'}):
            result = generate(date(2026, 10, 19))
        self.assertEqual(mock_api.call_count, 1)
        for key, value in FIRST_DAY_INTROS.items():
            self.assertEqual(result[key], value)

    def test_multilingual_slot_does_not_get_link(self):
        with patch.dict('os.environ', {'INTRO_POST_DATE':'2026-10-19',
                                       'CONTINUUM_URL':'https://example.org',
                                       'KOTOBA_URL':'https://example.org'}):
            # Check on the first fourth-day link opportunity within the rotation.
            from datetime import timedelta
            for n in range(1, 21):
                day = date(2026, 10, 19) + timedelta(days=n)
                lang, keys = multilingual_plan(day)
                for key in keys:
                    platform, slot = key.split('_', 1)
                    self.assertEqual(with_link('The localized post stays intact', platform, slot, day),
                                     'The localized post stays intact')

    @patch('social_automation.poster.reviewed_evening', return_value=None)
    @patch('social_automation.poster.api_json')
    def test_oversize_generation_and_localization_use_safe_native_fallback(self, api, _review):
        english = evergreen_ai_outputs()
        english['threads_morning'] = 'x' * 394  # Dec 24 observed failure
        def reply(obj):
            return {'output': [{'content': [{'type': 'output_text', 'text': json.dumps(obj)}]}]}
        day = date(2026, 10, 21)
        api.side_effect = [reply(english), reply({
            'x_morning': 'y' * 100, 'threads_morning': 'z' * 388,
        })]
        with patch.dict('os.environ', {'OPENAI_API_KEY': 'fake', 'INTRO_POST_DATE': '2026-10-19'}):
            actual = generate(day)
        self.assertEqual(len(validate(actual.copy())), 6)
        self.assertIn('No Japão', actual['x_morning'])
        self.assertIn('Vai viajar ao Japão', actual['threads_morning'])
        self.assertEqual(actual['x_afternoon'], evergreen_ai_outputs()['x_afternoon'])
        self.assertEqual(api.call_count, 2)
        self.assertNotIn('x' * 394, actual.values())
        self.assertEqual({k: actual[k] for k in EVENING_KEYS}, evergreen_evening(day))

    @patch('social_automation.poster.reviewed_evening', return_value=None)
    @patch('social_automation.poster.api_json')
    def test_curated_localization_all_rotating_languages(self, api, _review):
        def reply(obj):
            return {'output': [{'content': [{'type': 'output_text', 'text': json.dumps(obj)}]}]}
        for offset, required in [(2, 'Japão'), (3, 'Japón'), (4, 'Japon'), (5, '日本')]:
            with self.subTest(offset=offset):
                api.side_effect = [reply(evergreen_ai_outputs()), reply({
                    'x_morning': 'no URL allowed https://example.com', 'threads_morning': 'z' * 400,
                })]
                with patch.dict('os.environ', {'OPENAI_API_KEY': 'fake', 'INTRO_POST_DATE': '2026-10-19'}):
                    actual = generate(date(2026, 10, 19) + timedelta(days=offset))
                self.assertIn(required, actual['x_morning'])
                self.assertIn(required, actual['threads_morning'])
                self.assertEqual(len(validate(actual.copy())), 6)

    @patch('social_automation.poster.api_json', side_effect=RuntimeError('provider unavailable'))
    def test_network_or_auth_failure_not_disguised_as_copy_fallback(self, api):
        with patch.dict('os.environ', {'OPENAI_API_KEY': 'fake', 'INTRO_POST_DATE': '2026-10-19'}):
            with self.assertRaisesRegex(RuntimeError, 'provider unavailable'):
                generate(date(2026, 10, 21))
        self.assertEqual(api.call_count, 1)

    def test_six_keys(self):
        self.assertEqual(len(KEYS), 6)
        self.assertEqual(len(content_schema()['required']), 6)

    def test_scheduled_utc_conversion(self):
        times = target_datetimes(date(2026, 10, 18))
        self.assertEqual((times['morning'].hour, times['afternoon'].hour, times['evening'].hour), (1, 7, 13))

    def test_valid_demo(self):
        self.assertEqual(len(validate(demo_posts())), 6)

    def test_reject_long_x(self):
        posts = demo_posts()
        posts['x_morning'] = 'x' * 236
        with self.assertRaises(ValueError):
            validate(posts)

    def test_reject_urls_from_ai(self):
        posts = demo_posts()
        posts['threads_morning'] += ' https://fake.example'
        with self.assertRaises(ValueError):
            validate(posts)

    def test_no_url_when_not_set(self):
        with patch.dict('os.environ', {'KOTOBA_URL': ''}):
            self.assertEqual(with_link('hello', 'x', 'morning', date(2026, 10, 20)), 'hello')

    def test_no_url_on_nonpromo_slot(self):
        with patch.dict('os.environ', {'KOTOBA_URL': 'https://example.org'}):
            self.assertEqual(with_link('hello', 'x', 'afternoon', date(2026, 10, 20)), 'hello')

    @patch('social_automation.poster.buffer_query')
    def test_discovers_only_connected_channels(self, mock_query):
        mock_query.side_effect = [
            {'account': {'organizations': [{'id': 'org_1', 'name': 'Brand'}]}},
            {'channels': [
                {'id':'x1','name':'brand','service':'twitter','isDisconnected':False,'isLocked':False,'isQueuePaused':False},
                {'id':'t1','name':'brand','service':'threads','isDisconnected':False,'isLocked':False,'isQueuePaused':False},
            ]},
        ]
        chosen = discover_channels('test_key')
        self.assertEqual(chosen['x']['id'], 'x1')
        self.assertEqual(chosen['threads']['id'], 't1')

    def assert_graphql_balanced(self, query):
        stack = []
        expected = {')': '(', '}': '{', ']': '['}
        in_string = False
        escaped = False
        for ch in query:
            if in_string:
                if escaped:
                    escaped = False
                elif ch == "\\":
                    escaped = True
                elif ch == '"':
                    in_string = False
            elif ch == '"':
                in_string = True
            elif ch in '({[':
                stack.append(ch)
            elif ch in ')}]':
                self.assertTrue(stack, f'Unmatched closing {ch} in GraphQL query')
                self.assertEqual(stack.pop(), expected[ch], f'Malformed GraphQL query before {ch}')
        self.assertFalse(in_string, 'Unterminated quoted value')
        self.assertEqual(stack, [], 'Unclosed GraphQL delimiters')

    @patch('social_automation.poster.buffer_query')
    def test_prevents_rescheduling_same_slots(self, mock_query):
        channels = {'x':{'id':'x1','orgId':'org_1'}, 'threads':{'id':'t1','orgId':'org_1'}}
        mock_query.return_value={'posts': {'edges': [
            {'node':{'id':'p1','channelId':'x1','dueAt':'2026-10-18T01:00:00.000Z'}},
            {'node':{'id':'p2','channelId':'t1','dueAt':'2026-10-18T13:00:00.000Z'}},
        ]}}
        found=scheduled_slots('test_key', channels, date(2026,10,18))
        self.assertEqual(found,{('x','morning'),('threads','evening')})
        self.assert_graphql_balanced(mock_query.call_args.args[0])
        self.assertIn('status: [scheduled, sent]', mock_query.call_args.args[0])

    @patch('social_automation.poster.buffer_query')
    def test_create_post_uses_expected_graphql(self, mock_query):
        mock_query.return_value={'createPost':{'post':{'id':'scheduled_1'}}}
        post_id=schedule('test_key','x1','Hello there',target_datetimes(date(2026,10,18))['morning'])
        self.assertEqual(post_id, 'scheduled_1')
        query=mock_query.call_args.args[0]
        self.assert_graphql_balanced(query)
        self.assertIn('schedulingType: automatic',query)
        self.assertIn('dueAt: "2026-10-18T01:00:00.000Z"',query)

if __name__ == '__main__':
    unittest.main()

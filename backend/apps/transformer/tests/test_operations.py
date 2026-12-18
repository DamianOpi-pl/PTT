"""
Tests for transformer operations.
Run: python manage.py test apps.transformer.tests
"""
from django.test import TestCase
from apps.transformer.operations import (
    RemoveDuplicatesOperation,
    RemoveEmptyLinesOperation,
    TrimLinesOperation,
    SortLinesOperation,
    FindReplaceOperation,
)


class RemoveDuplicatesOperationTest(TestCase):
    def test_removes_duplicates(self):
        op = RemoveDuplicatesOperation()
        result = op.execute("apple\nbanana\napple\ncherry\nbanana")
        self.assertEqual(result, "apple\nbanana\ncherry")

    def test_empty_input(self):
        op = RemoveDuplicatesOperation()
        self.assertEqual(op.execute(""), "")

    def test_case_insensitive(self):
        op = RemoveDuplicatesOperation(parameters={'case_insensitive': True})
        result = op.execute("Apple\napple\nBANANA")
        self.assertEqual(result, "Apple\nBANANA")


class RemoveEmptyLinesTest(TestCase):
    def test_removes_empty_lines(self):
        from apps.transformer.operations import RemoveEmptyLinesOperation
        op = RemoveEmptyLinesOperation()
        result = op.execute("line1\n\nline2\n\n\nline3")
        self.assertEqual(result, "line1\nline2\nline3")


class UppercaseOperationTest(TestCase):
    def test_uppercase(self):
        from apps.transformer.operations.uppercase import UppercaseOperation
        op = UppercaseOperation()
        self.assertEqual(op.execute("hello world"), "HELLO WORLD")

    def test_empty(self):
        from apps.transformer.operations.uppercase import UppercaseOperation
        self.assertEqual(UppercaseOperation().execute(""), "")


class LowercaseOperationTest(TestCase):
    def test_lowercase(self):
        from apps.transformer.operations.lowercase import LowercaseOperation
        op = LowercaseOperation()
        self.assertEqual(op.execute("HELLO World"), "hello world")


class TitleCaseOperationTest(TestCase):
    def test_title_case(self):
        from apps.transformer.operations.title_case import TitleCaseOperation
        op = TitleCaseOperation()
        self.assertEqual(op.execute("hello world\nfoo bar"), "Hello World\nFoo Bar")

    def test_apostrophe_not_capitalized(self):
        from apps.transformer.operations.title_case import TitleCaseOperation
        op = TitleCaseOperation()
        # "Don'T" (Python str.title behavior) is wrong — should be "Don't"
        self.assertEqual(op.execute("don't"), "Don't")


class SentenceCaseOperationTest(TestCase):
    def test_sentence_case(self):
        from apps.transformer.operations.sentence_case import SentenceCaseOperation
        op = SentenceCaseOperation()
        result = op.execute("hello world. foo bar! baz qux?")
        self.assertEqual(result, "Hello world. Foo bar! Baz qux?")

    def test_empty(self):
        from apps.transformer.operations.sentence_case import SentenceCaseOperation
        self.assertEqual(SentenceCaseOperation().execute(""), "")


class ReverseLinesOperationTest(TestCase):
    def test_reverses_lines(self):
        from apps.transformer.operations.reverse_lines import ReverseLinesOperation
        op = ReverseLinesOperation()
        result = op.execute("a\nb\nc")
        self.assertEqual(result, "c\nb\na")

    def test_single_line(self):
        from apps.transformer.operations.reverse_lines import ReverseLinesOperation
        self.assertEqual(ReverseLinesOperation().execute("only"), "only")

    def test_empty(self):
        from apps.transformer.operations.reverse_lines import ReverseLinesOperation
        self.assertEqual(ReverseLinesOperation().execute(""), "")


class ShuffleLinesOperationTest(TestCase):
    def test_shuffle_preserves_lines(self):
        from apps.transformer.operations.shuffle_lines import ShuffleLinesOperation
        text = "a\nb\nc\nd\ne"
        op = ShuffleLinesOperation(parameters={'seed': '42'})
        result = op.execute(text)
        self.assertEqual(sorted(result.splitlines()), sorted(text.splitlines()))

    def test_reproducible_with_seed(self):
        from apps.transformer.operations.shuffle_lines import ShuffleLinesOperation
        text = "a\nb\nc\nd\ne"
        op1 = ShuffleLinesOperation(parameters={'seed': '42'})
        op2 = ShuffleLinesOperation(parameters={'seed': '42'})
        self.assertEqual(op1.execute(text), op2.execute(text))


class JoinLinesOperationTest(TestCase):
    def test_join_with_comma(self):
        from apps.transformer.operations.join_lines import JoinLinesOperation
        op = JoinLinesOperation(parameters={'delimiter': ', '})
        self.assertEqual(op.execute("a\nb\nc"), "a, b, c")

    def test_join_default_delimiter(self):
        from apps.transformer.operations.join_lines import JoinLinesOperation
        op = JoinLinesOperation()
        self.assertEqual(op.execute("a\nb\nc"), "a, b, c")

    def test_empty(self):
        from apps.transformer.operations.join_lines import JoinLinesOperation
        self.assertEqual(JoinLinesOperation().execute(""), "")


class SplitIntoLinesOperationTest(TestCase):
    def test_split_by_comma(self):
        from apps.transformer.operations.split_into_lines import SplitIntoLinesOperation
        op = SplitIntoLinesOperation(parameters={'delimiter': ','})
        self.assertEqual(op.execute("a,b,c"), "a\nb\nc")

    def test_trim_items(self):
        from apps.transformer.operations.split_into_lines import SplitIntoLinesOperation
        op = SplitIntoLinesOperation(parameters={'delimiter': ',', 'trim_items': True})
        self.assertEqual(op.execute("a , b , c"), "a\nb\nc")

    def test_no_trim(self):
        from apps.transformer.operations.split_into_lines import SplitIntoLinesOperation
        op = SplitIntoLinesOperation(parameters={'delimiter': ',', 'trim_items': False})
        self.assertEqual(op.execute("a , b"), "a \n b")


class AddPrefixSuffixOperationTest(TestCase):
    def test_add_prefix(self):
        from apps.transformer.operations.add_prefix_suffix import AddPrefixSuffixOperation
        op = AddPrefixSuffixOperation(parameters={'prefix': '- '})
        self.assertEqual(op.execute("apple\nbanana"), "- apple\n- banana")

    def test_add_suffix(self):
        from apps.transformer.operations.add_prefix_suffix import AddPrefixSuffixOperation
        op = AddPrefixSuffixOperation(parameters={'suffix': ';'})
        self.assertEqual(op.execute("apple\nbanana"), "apple;\nbanana;")

    def test_add_both(self):
        from apps.transformer.operations.add_prefix_suffix import AddPrefixSuffixOperation
        op = AddPrefixSuffixOperation(parameters={'prefix': '"', 'suffix': '"'})
        self.assertEqual(op.execute("apple\nbanana"), '"apple"\n"banana"')

    def test_empty_input(self):
        from apps.transformer.operations.add_prefix_suffix import AddPrefixSuffixOperation
        self.assertEqual(AddPrefixSuffixOperation().execute(""), "")


class Base64EncodeOperationTest(TestCase):
    def test_encode(self):
        from apps.transformer.operations.base64_encode import Base64EncodeOperation
        op = Base64EncodeOperation()
        self.assertEqual(op.execute("hello"), "aGVsbG8=")

    def test_empty(self):
        from apps.transformer.operations.base64_encode import Base64EncodeOperation
        self.assertEqual(Base64EncodeOperation().execute(""), "")

    def test_roundtrip(self):
        from apps.transformer.operations.base64_encode import Base64EncodeOperation
        from apps.transformer.operations.base64_decode import Base64DecodeOperation
        original = "hello world\nfoo bar"
        encoded = Base64EncodeOperation().execute(original)
        decoded = Base64DecodeOperation().execute(encoded)
        self.assertEqual(decoded, original)


class Base64DecodeOperationTest(TestCase):
    def test_decode(self):
        from apps.transformer.operations.base64_decode import Base64DecodeOperation
        op = Base64DecodeOperation()
        self.assertEqual(op.execute("aGVsbG8="), "hello")

    def test_invalid_input_raises_instead_of_returning_error_text(self):
        from apps.transformer.operations.base64_decode import Base64DecodeOperation
        op = Base64DecodeOperation()
        with self.assertRaises(ValueError):
            op.execute("not valid base64!!!")

    def test_binary_data_raises(self):
        from apps.transformer.operations.base64_decode import Base64DecodeOperation
        with self.assertRaises(ValueError):
            Base64DecodeOperation().execute("/9j/4AAQ")

    def test_url_safe_alphabet_is_accepted_automatically(self):
        from apps.transformer.operations.base64_decode import Base64DecodeOperation
        self.assertEqual(Base64DecodeOperation().execute("8J-YgA"), "\U0001F600")

    def test_missing_padding_and_line_breaks(self):
        from apps.transformer.operations.base64_decode import Base64DecodeOperation
        self.assertEqual(Base64DecodeOperation().execute("aGVs\nbG8"), "hello")


class UrlEncodeOperationTest(TestCase):
    def test_encode_spaces(self):
        from apps.transformer.operations.url_encode import UrlEncodeOperation
        op = UrlEncodeOperation()
        self.assertEqual(op.execute("hello world"), "hello%20world")

    def test_encode_special_chars(self):
        from apps.transformer.operations.url_encode import UrlEncodeOperation
        op = UrlEncodeOperation()
        self.assertEqual(op.execute("foo=bar&baz=1"), "foo%3Dbar%26baz%3D1")

    def test_empty(self):
        from apps.transformer.operations.url_encode import UrlEncodeOperation
        self.assertEqual(UrlEncodeOperation().execute(""), "")


class UrlDecodeOperationTest(TestCase):
    def test_decode(self):
        from apps.transformer.operations.url_decode import UrlDecodeOperation
        op = UrlDecodeOperation()
        self.assertEqual(op.execute("hello%20world"), "hello world")

    def test_roundtrip(self):
        from apps.transformer.operations.url_encode import UrlEncodeOperation
        from apps.transformer.operations.url_decode import UrlDecodeOperation
        original = "hello world & foo=bar"
        encoded = UrlEncodeOperation().execute(original)
        decoded = UrlDecodeOperation().execute(encoded)
        self.assertEqual(decoded, original)


class FindReplaceEscapeSequencesTest(TestCase):
    def test_newline_in_find(self):
        """\\n in find field matches actual newlines"""
        op = FindReplaceOperation(parameters={'find': r'\n', 'replace': ','})
        result = op.execute("a\nb\nc")
        self.assertEqual(result, "a,b,c")

    def test_newline_in_replace(self):
        """\\n in replace field inserts actual newlines"""
        op = FindReplaceOperation(parameters={'find': ',', 'replace': r'\n'})
        result = op.execute("a,b,c")
        self.assertEqual(result, "a\nb\nc")

    def test_tab_in_replace(self):
        """\\t in replace field inserts actual tabs"""
        op = FindReplaceOperation(parameters={'find': ',', 'replace': r'\t'})
        result = op.execute("a,b")
        self.assertEqual(result, "a\tb")

    def test_literal_backslash(self):
        """\\\\  decodes to a single backslash"""
        op = FindReplaceOperation(parameters={'find': r'\\', 'replace': '/'})
        result = op.execute(r"a\b")
        self.assertEqual(result, "a/b")

    def test_plain_text_unchanged(self):
        """Text with no escape sequences is unaffected (regression)"""
        op = FindReplaceOperation(parameters={'find': 'hello', 'replace': 'world'})
        result = op.execute("say hello")
        self.assertEqual(result, "say world")

    def test_case_insensitive_still_works(self):
        """case_sensitive=False still works after decoding"""
        op = FindReplaceOperation(parameters={
            'find': 'HELLO', 'replace': 'hi', 'case_sensitive': False
        })
        result = op.execute("say hello")
        self.assertEqual(result, "say hi")

    def test_carriage_return_in_replace(self):
        """\r in replace field inserts a carriage return"""
        op = FindReplaceOperation(parameters={'find': ',', 'replace': r'\r'})
        result = op.execute("a,b")
        self.assertEqual(result, "a\rb")

    def test_combined_escapes_in_find(self):
        """\\r\\n in find matches Windows line endings"""
        op = FindReplaceOperation(parameters={'find': r'\r\n', 'replace': r'\n'})
        result = op.execute("a\r\nb\r\nc")
        self.assertEqual(result, "a\nb\nc")

    def test_escape_in_find_case_insensitive(self):
        """escape sequence in find works with case_sensitive=False"""
        op = FindReplaceOperation(parameters={
            'find': r'\n', 'replace': ',', 'case_sensitive': False
        })
        result = op.execute("a\nb\nc")
        self.assertEqual(result, "a,b,c")

    def test_case_insensitive_replacement_is_literal(self):
        """Backslashes and group references in the replacement are plain text"""
        op = FindReplaceOperation(parameters={
            'find': 'ala', 'replace': r'C:\\dir \\1 \\g<0>', 'case_sensitive': False
        })
        self.assertEqual(op.execute("Ala"), r"C:\dir \1 \g<0>")


class UnicodeCaseTest(TestCase):
    def test_sentence_case_capitalizes_non_ascii_letters(self):
        from apps.transformer.operations.sentence_case import SentenceCaseOperation
        self.assertEqual(
            SentenceCaseOperation().execute("ALA MA KOTA. żaba też! ósmy raz?"),
            "Ala ma kota. Żaba też! Ósmy raz?",
        )

    def test_title_case_handles_typographic_apostrophe(self):
        from apps.transformer.operations.title_case import TitleCaseOperation
        self.assertEqual(TitleCaseOperation().execute("żółw don’t"), "Żółw Don’t")


class ParameterValidationTest(TestCase):
    def test_wrong_parameter_types_are_rejected(self):
        from apps.transformer.operations.join_lines import JoinLinesOperation
        from apps.transformer.operations.filter_contains import FilterContainsOperation
        from apps.transformer.operations.trim_lines import TrimLinesOperation
        with self.assertRaises(ValueError):
            JoinLinesOperation(parameters={'delimiter': 5})
        with self.assertRaises(ValueError):
            FilterContainsOperation(parameters={'search_text': 'a', 'case_sensitive': 'false'})
        with self.assertRaises(ValueError):
            TrimLinesOperation(parameters={'trim_type': 'sideways'})
        with self.assertRaises(ValueError):
            FindReplaceOperation(parameters={'find': None})

    def test_valid_parameters_pass(self):
        from apps.transformer.operations.join_lines import JoinLinesOperation
        self.assertEqual(JoinLinesOperation(parameters={'delimiter': '-'}).execute("a\nb"), "a-b")


class TransformViewTest(TestCase):
    def post(self, payload):
        from rest_framework.test import APIRequestFactory
        from apps.transformer.views import TransformView
        request = APIRequestFactory().post('/api/transform/transform/', payload, format='json')
        return TransformView.as_view()(request)

    def setUp(self):
        from django.core.cache import cache
        cache.clear()

    def test_transform_ok(self):
        response = self.post({'text': 'zażółć', 'operation': 'uppercase'})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['output_text'], 'ZAŻÓŁĆ')

    def test_unknown_operation_is_404(self):
        self.assertEqual(self.post({'text': 'a', 'operation': 'nope'}).status_code, 404)

    def test_bad_parameters_are_400_not_500(self):
        response = self.post({'text': 'a\nb', 'operation': 'join_lines', 'parameters': {'delimiter': 5}})
        self.assertEqual(response.status_code, 400)

    def test_invalid_base64_is_400(self):
        response = self.post({'text': 'not base64!!!', 'operation': 'base64_decode'})
        self.assertEqual(response.status_code, 400)

    def test_text_over_the_limit_is_rejected(self):
        with self.settings(TRANSFORM_MAX_TEXT_LENGTH=10):
            response = self.post({'text': 'x' * 11, 'operation': 'uppercase'})
        self.assertEqual(response.status_code, 400)

    def test_unexpected_errors_do_not_leak_details(self):
        from unittest import mock
        from apps.transformer.operations.uppercase import UppercaseOperation
        with mock.patch.object(UppercaseOperation, 'execute', side_effect=RuntimeError('secret detail')):
            response = self.post({'text': 'a', 'operation': 'uppercase'})
        self.assertEqual(response.status_code, 500)
        self.assertNotIn('secret detail', str(response.data))

    def test_requests_are_throttled(self):
        from apps.transformer.views import TransformView
        with mock_rate(TransformView, '2/min'):
            codes = [self.post({'text': 'a', 'operation': 'uppercase'}).status_code for _ in range(3)]
        self.assertEqual(codes, [200, 200, 429])


def mock_rate(view, rate):
    """Temporarily set the throttle rate of a view's scope."""
    from unittest import mock
    from rest_framework.throttling import ScopedRateThrottle
    return mock.patch.object(ScopedRateThrottle, 'THROTTLE_RATES', {view.throttle_scope: rate})

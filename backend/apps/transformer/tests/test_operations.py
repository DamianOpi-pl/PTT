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


class SentenceCaseOperationTest(TestCase):
    def test_sentence_case(self):
        from apps.transformer.operations.sentence_case import SentenceCaseOperation
        op = SentenceCaseOperation()
        result = op.execute("hello world. foo bar! baz qux?")
        self.assertEqual(result, "Hello world. Foo bar! Baz qux?")

    def test_empty(self):
        from apps.transformer.operations.sentence_case import SentenceCaseOperation
        self.assertEqual(SentenceCaseOperation().execute(""), "")

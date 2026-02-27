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

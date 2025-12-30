"""
Base operation class for text transformations
"""
from abc import ABC, abstractmethod
from typing import Any, Dict, List


class BaseOperation(ABC):
    """
    Base class for all text transformation operations.
    Each operation is self-contained and stateless.
    """

    # These must be defined by subclasses
    name: str = ""
    description: str = ""

    def __init__(self, parameters: Dict[str, Any] = None):
        """
        Initialize operation with parameters

        Args:
            parameters: Dictionary of operation-specific parameters
        """
        self.parameters = parameters or {}
        self.validate_parameters()

    @abstractmethod
    def execute(self, text: str) -> str:
        """
        Execute the transformation on input text

        Args:
            text: Input text to transform

        Returns:
            Transformed text
        """
        pass

    def validate_parameters(self):
        """
        Validate parameters for this operation.
        Override in subclass if validation is needed.
        """
        pass

    @classmethod
    def get_parameter_schema(cls) -> List[Dict[str, Any]]:
        """
        Get the parameter schema for this operation.
        Override in subclass to define parameters.

        Returns:
            List of parameter definitions with name, type, default, description
        """
        return []

    def get_statistics(self, input_text: str, output_text: str) -> Dict[str, Any]:
        """
        Calculate statistics for the transformation

        Args:
            input_text: Original text
            output_text: Transformed text

        Returns:
            Dictionary with statistics
        """
        return {
            'input': {
                'lines': len(input_text.splitlines()),
                'words': len(input_text.split()),
                'characters': len(input_text),
            },
            'output': {
                'lines': len(output_text.splitlines()),
                'words': len(output_text.split()),
                'characters': len(output_text),
            }
        }

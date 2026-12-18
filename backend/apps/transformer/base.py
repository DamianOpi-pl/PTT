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
        self._validate_parameter_types()
        self.validate_parameters()

    def _validate_parameter_types(self) -> None:
        """Reject parameter values whose type does not match the schema."""
        for spec in self.get_parameter_schema():
            name = spec['name']
            if name not in self.parameters:
                continue
            value = self.parameters[name]
            kind = spec.get('type')
            if kind == 'boolean' and not isinstance(value, bool):
                raise ValueError(f"Parameter '{name}' must be true or false")
            if kind == 'string' and not isinstance(value, str):
                raise ValueError(f"Parameter '{name}' must be text")
            if kind == 'choice' and value not in spec.get('choices', []):
                raise ValueError(f"Parameter '{name}' must be one of: {', '.join(spec.get('choices', []))}")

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

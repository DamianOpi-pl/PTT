"""
Operation Registry - Plugin-like architecture for text transformations
"""
from typing import Dict, Type, List
from .base import BaseOperation


class OperationRegistry:
    """
    Registry for text transformation operations.
    Operations self-register when imported.
    """

    def __init__(self):
        self._operations: Dict[str, Type[BaseOperation]] = {}

    def register(self, operation_class: Type[BaseOperation]):
        """Register an operation class"""
        if not hasattr(operation_class, 'name') or not operation_class.name:
            raise ValueError(f"Operation {operation_class.__name__} must have a 'name' attribute")

        self._operations[operation_class.name] = operation_class
        return operation_class

    def get(self, name: str) -> Type[BaseOperation]:
        """Get an operation class by name"""
        if name not in self._operations:
            raise KeyError(f"Operation '{name}' not found in registry")
        return self._operations[name]

    def all(self) -> Dict[str, Type[BaseOperation]]:
        """Get all registered operations"""
        return self._operations.copy()

    def list_operations(self) -> List[dict]:
        """List all operations with their metadata for API"""
        return [
            {
                'name': op.name,
                'description': op.description,
                'parameters': op.get_parameter_schema()
            }
            for op in self._operations.values()
        ]


# Global registry instance
registry = OperationRegistry()

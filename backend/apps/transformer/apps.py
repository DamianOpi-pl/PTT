from django.apps import AppConfig


class TransformerConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'transformer'

    def ready(self):
        # Import operations to register them
        from . import operations  # noqa

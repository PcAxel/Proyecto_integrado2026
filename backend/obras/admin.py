from django.contrib import admin

from .models import Obra


@admin.register(Obra)
class ObraAdmin(admin.ModelAdmin):
    list_display = ('codigo', 'nombre', 'cliente', 'estado', 'supervisor', 'fecha_inicio', 'fecha_fin', 'created_at')
    list_filter = ('estado',)
    search_fields = ('codigo', 'nombre', 'cliente')

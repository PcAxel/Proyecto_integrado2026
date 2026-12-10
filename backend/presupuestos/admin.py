from django.contrib import admin

from .models import Presupuesto


@admin.register(Presupuesto)
class PresupuestoAdmin(admin.ModelAdmin):
    list_display = ('codigo', 'cliente', 'estado', 'costo_estimado', 'creado_por', 'created_at')
    list_filter = ('estado',)
    search_fields = ('codigo', 'cliente')

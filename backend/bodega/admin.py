from django.contrib import admin

from .models import Articulo, MovimientoCardex


@admin.register(Articulo)
class ArticuloAdmin(admin.ModelAdmin):
    list_display = ('codigo', 'nombre', 'unidad', 'stock', 'stock_minimo', 'costo_unitario', 'activo')
    list_filter = ('activo',)
    search_fields = ('codigo', 'nombre')


@admin.register(MovimientoCardex)
class MovimientoCardexAdmin(admin.ModelAdmin):
    list_display = ('id', 'created_at', 'tipo', 'articulo', 'cantidad', 'saldo', 'obra', 'usuario', 'referencia')
    list_filter = ('tipo',)
    list_select_related = ('articulo', 'obra', 'usuario')

    # El Cardex solo se agrega (un error se corrige con un AJUSTE): desde el admin solo se consulta.
    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False

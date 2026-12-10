"""Panel /admin/ de las tablas del ERP: una entrada por tabla lógica, ordenada de lo más reciente a lo más antiguo y de solo lectura.

Los libros (Cardex, auditoría) solo admiten altas y toda escritura pasa por las reglas del servidor (escritura.py), así que el admin
nunca agrega, edita ni borra: solo muestra.
"""
import json

from django.contrib import admin

from . import reglas
from .models import (Articulo, FacturaCompra, HojaServicio, LogAuditoria, MovimientoCardex, Obra, OrdenCompra, Presupuesto,
                     RecepcionBodega, Registro)


def dato(clave, titulo):
    """Columna del changelist que muestra una clave del JSON `datos`."""
    def columna(obj):
        valor = obj.datos.get(clave)
        return '—' if valor in (None, '') else valor
    columna.short_description = titulo
    return columna


def filtro(clave, titulo):
    """Filtro lateral por los valores que toma una clave del JSON `datos` en la tabla (estado, tipo, acción…)."""
    class Filtro(admin.SimpleListFilter):
        title = titulo
        parameter_name = clave

        def lookups(self, request, model_admin):
            valores = model_admin.get_queryset(request).values_list(f'datos__{clave}', flat=True)
            # El valor viaja como JSON en la URL para que los booleanos (CU30) filtren como booleanos y no como texto.
            return [(json.dumps(v), str(v)) for v in sorted({v for v in valores if v not in (None, '')}, key=str)]

        def queryset(self, request, queryset):
            return queryset.filter(**{f'datos__{clave}': json.loads(self.value())}) if self.value() else queryset
    return Filtro


class TablaERPAdmin(admin.ModelAdmin):
    tabla = None
    filtros_extra = {}
    ordering = ('-id',)  # el id interno crece con cada alta: lo más reciente primero
    search_fields = ('rid',)
    list_per_page = 50

    def get_queryset(self, request):
        return super().get_queryset(request).filter(tabla=self.tabla, **self.filtros_extra)

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(Articulo)
class ArticuloAdmin(TablaERPAdmin):
    tabla = 'articulos'
    ordering = ('rid',)
    list_display = ('rid', dato('sku', 'SKU'), dato('nombre', 'Nombre'), dato('categoria', 'Categoría'), dato('unidad', 'Unidad'),
                    'stock_actual', dato('stock_minimo', 'Stock mínimo'), dato('activo', 'Activo'))
    list_filter = (filtro('categoria', 'categoría'),)

    @admin.display(description='Stock actual')
    def stock_actual(self, obj):
        # El stock no se guarda: es la suma con signo de los movimientos del Cardex del artículo (misma regla que el servidor).
        movs = Registro.objects.filter(tabla='cardex', datos__articulo_id=obj.rid).values_list('datos', flat=True)
        return reglas.stock(movs, obj.rid)


class CardexAdmin(TablaERPAdmin):
    tabla = 'cardex'
    list_display = ('rid', dato('fecha', 'Fecha'), dato('tipo', 'Tipo'), dato('articulo_id', 'Artículo'), dato('cantidad', 'Cantidad'),
                    dato('signo', 'Signo'), dato('obra_id', 'Obra'), dato('usuario_id', 'Usuario'), dato('referencia', 'Referencia'))


@admin.register(MovimientoCardex)
class MovimientoCardexAdmin(CardexAdmin):
    list_filter = (filtro('tipo', 'tipo'),)


@admin.register(RecepcionBodega)
class RecepcionBodegaAdmin(CardexAdmin):
    filtros_extra = {'datos__tipo': reglas.RECEPCION}  # ingreso directo por guía de despacho


@admin.register(Obra)
class ObraAdmin(TablaERPAdmin):
    tabla = 'obras'
    list_display = ('rid', dato('nombre', 'Nombre'), dato('cliente_id', 'Cliente'), dato('tipo', 'Tipo'), dato('estado', 'Estado'),
                    dato('es_emergencia_sin_presupuesto', 'Emergencia CU30'), dato('presupuesto_id', 'Presupuesto'),
                    dato('fecha_inicio', 'Inicio'), dato('fecha_fin_estimada', 'Fin estimado'))
    list_filter = (filtro('estado', 'estado'), filtro('es_emergencia_sin_presupuesto', 'emergencia CU30'))


@admin.register(Presupuesto)
class PresupuestoAdmin(TablaERPAdmin):
    tabla = 'presupuestos'
    list_display = ('rid', dato('titulo', 'Título'), dato('cliente_id', 'Cliente'), dato('tipo_obra', 'Tipo de obra'),
                    dato('estado', 'Estado'), dato('fecha', 'Fecha'))
    list_filter = (filtro('estado', 'estado'),)


@admin.register(OrdenCompra)
class OrdenCompraAdmin(TablaERPAdmin):
    tabla = 'ordenes_compra'
    list_display = ('rid', dato('solicitud_id', 'Solicitud'), dato('proveedor_id', 'Proveedor'), dato('fecha', 'Fecha'),
                    dato('estado', 'Estado'))
    list_filter = (filtro('estado', 'estado'),)


@admin.register(FacturaCompra)
class FacturaCompraAdmin(TablaERPAdmin):
    tabla = 'facturas'
    list_display = ('rid', dato('numero', 'N° factura'), dato('proveedor_id', 'Proveedor'), dato('fecha', 'Fecha'),
                    dato('neto', 'Neto'), dato('iva', 'IVA'), dato('total', 'Total'), dato('estado', 'Estado'))
    list_filter = (filtro('estado', 'estado'),)


@admin.register(HojaServicio)
class HojaServicioAdmin(TablaERPAdmin):
    tabla = 'hojas'
    list_display = ('rid', dato('obra_id', 'Obra'), dato('tecnico_id', 'Técnico'), dato('fecha', 'Fecha'), dato('estado', 'Estado'),
                    dato('horas_trabajadas', 'Horas'), dato('firma_cliente', 'Firma cliente'))
    list_filter = (filtro('estado', 'estado'),)


@admin.register(LogAuditoria)
class LogAuditoriaAdmin(TablaERPAdmin):
    tabla = 'auditoria'
    list_display = ('rid', dato('fecha', 'Fecha'), dato('usuario_nombre', 'Usuario'), dato('rol', 'Rol'), dato('accion', 'Acción'),
                    dato('entidad', 'Entidad'), dato('entidad_id', 'Id entidad'), dato('ip', 'IP'))
    list_filter = (filtro('accion', 'acción'), filtro('rol', 'rol'))

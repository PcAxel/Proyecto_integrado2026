from django.db import models


class Registro(models.Model):
    """Fila de una tabla del ERP (clientes, obras, cardex…) con la misma forma que usa el frontend.

    Las tablas de negocio comparten esta estructura para conservar el modelo de datos original de la app;
    lo que hace cumplir el servidor (permisos por rol, libros inmutables, reglas de stock, auditoría) vive en
    `tablas.py` y `reglas.py`, no en el cliente.
    """
    tabla = models.CharField(max_length=30)
    rid = models.CharField(max_length=30)  # id público: «OB-0004», «MOV-000012»…
    datos = models.JSONField()
    creado = models.DateTimeField(auto_now_add=True)
    actualizado = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=['tabla', 'rid'], name='registro_unico_por_tabla')]
        indexes = [models.Index(fields=['tabla', 'creado'])]
        ordering = ['id']

    def fila(self):
        return {**self.datos, 'id': self.rid}


# Vistas del panel /admin/ sobre las tablas del ERP. Son proxies de Registro: no crean tablas ni columnas,
# solo dan a cada tabla lógica su propia entrada (de solo lectura) en el admin. El filtro por tabla vive en erp/admin.py.
def _vista(nombre, singular, plural):
    meta = type('Meta', (), {'proxy': True, 'verbose_name': singular, 'verbose_name_plural': plural})
    return type(nombre, (Registro,), {'__module__': __name__, 'Meta': meta})


Articulo = _vista('Articulo', 'artículo', 'artículos')
MovimientoCardex = _vista('MovimientoCardex', 'movimiento del Cardex', 'movimientos del Cardex')
RecepcionBodega = _vista('RecepcionBodega', 'recepción de bodega', 'recepciones de bodega')
Obra = _vista('Obra', 'obra', 'obras')
Presupuesto = _vista('Presupuesto', 'presupuesto', 'presupuestos')
OrdenCompra = _vista('OrdenCompra', 'orden de compra', 'órdenes de compra')
FacturaCompra = _vista('FacturaCompra', 'factura de compra', 'facturas de compra')
HojaServicio = _vista('HojaServicio', 'hoja de servicio', 'hojas de servicio')
LogAuditoria = _vista('LogAuditoria', 'evento de auditoría', 'log de auditoría')

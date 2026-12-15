"""Reglas de negocio que el servidor hace cumplir (presupuestos, obras, hojas, retiros, compras)."""
from erp.escritura import uid
from erp.models import Registro

from .test_erp import ErpBase, crear


class Negocio(ErpBase):
    def setUp(self):
        super().setUp()
        self.pres = {'titulo': 'P', 'cliente_id': 'CLI-001', 'tipo_obra': 'INSTALACION',
                     'materiales': [], 'mano_obra': [], 'adicionales': [{'monto': 700}], 'precio_venta_neto': 1000}

    def insertar(self, rol, tabla, fila):
        return self.lote(rol, {'op': 'insert', 'tabla': tabla, 'fila': fila})

    def parchar(self, rol, tabla, rid, cambios):
        return self.lote(rol, {'op': 'patch', 'tabla': tabla, 'id': rid, 'cambios': cambios})

    def datos(self, tabla, rid):
        return Registro.objects.get(tabla=tabla, rid=rid).datos


class PresupuestoTests(Negocio):
    def nuevo(self, **extra):
        r = self.insertar('FINANZAS', 'presupuestos', {'id': 'PRE-0001', **self.pres, 'estado': 'APROBADO', 'aprobado_por': 'U-001', **extra})
        self.assertEqual(r.status_code, 200, r.content)

    def test_nace_borrador_sin_aprobador_aunque_el_cliente_diga_otra_cosa(self):
        self.nuevo()
        d = self.datos('presupuestos', 'PRE-0001')
        self.assertEqual((d['estado'], d['aprobado_por']), ('BORRADOR', None))

    def test_flujo_enviar_aprobar_con_margen_suficiente(self):
        self.nuevo(adicionales=[{'monto': 700}])  # margen 30 %
        self.assertEqual(self.parchar('FINANZAS', 'presupuestos', 'PRE-0001', {'estado': 'APROBADO'}).status_code, 409)  # sin enviar
        self.assertEqual(self.parchar('FINANZAS', 'presupuestos', 'PRE-0001', {'estado': 'ENVIADO'}).status_code, 200)
        r = self.parchar('FINANZAS', 'presupuestos', 'PRE-0001', {'estado': 'APROBADO', 'aprobado_por': 'U-999'})
        self.assertEqual(r.status_code, 200)
        self.assertEqual(self.datos('presupuestos', 'PRE-0001')['aprobado_por'], uid(self.users['FINANZAS']))  # lo fija el servidor
        self.assertEqual(self.parchar('FINANZAS', 'presupuestos', 'PRE-0001', {'titulo': 'otro'}).status_code, 409)  # aprobado = inmutable

    def test_enviar_a_aprobacion_avisa_a_finanzas_y_gerencia_pero_no_a_quien_envia(self):
        from notificaciones.models import Notification
        self.nuevo()
        self.assertEqual(self.parchar('OPERACIONES', 'presupuestos', 'PRE-0001', {'estado': 'ENVIADO'}).status_code, 200)
        avisos = Notification.objects.filter(mensaje__contains='PRE-0001')
        self.assertEqual({n.usuario_destino.role for n in avisos}, {'FINANZAS', 'ADMIN'})
        self.assertTrue(all('enviado a aprobación' in n.mensaje and not n.leida for n in avisos))

    def test_aprobar_o_rechazar_avisa_a_quien_lo_envio(self):
        from notificaciones.models import Notification
        self.nuevo(adicionales=[{'monto': 700}])  # margen 30 %
        self.parchar('OPERACIONES', 'presupuestos', 'PRE-0001', {'estado': 'ENVIADO', 'enviado_por': 'U-999'})
        self.assertEqual(self.datos('presupuestos', 'PRE-0001')['enviado_por'], uid(self.users['OPERACIONES']))  # lo fija el servidor
        Notification.objects.all().delete()
        self.assertEqual(self.parchar('FINANZAS', 'presupuestos', 'PRE-0001', {'estado': 'APROBADO'}).status_code, 200)
        avisos = list(Notification.objects.all())
        self.assertEqual([n.usuario_destino for n in avisos], [self.users['OPERACIONES']])
        self.assertIn('Finanzas aprobó el presupuesto PRE-0001', avisos[0].mensaje)

        Registro.objects.filter(tabla='presupuestos', rid='PRE-0001').update(datos={**self.datos('presupuestos', 'PRE-0001'), 'estado': 'ENVIADO'})
        Notification.objects.all().delete()
        self.assertEqual(self.parchar('FINANZAS', 'presupuestos', 'PRE-0001', {'estado': 'RECHAZADO', 'motivo_rechazo': 'Precio fuera de mercado'}).status_code, 200)
        self.assertEqual([n.mensaje for n in Notification.objects.filter(usuario_destino=self.users['OPERACIONES'])],
                         ['Finanzas rechazó el presupuesto PRE-0001 (%s): Precio fuera de mercado' % self.datos('presupuestos', 'PRE-0001')['titulo']])

    def test_presupuesto_enviado_antes_del_cambio_avisa_a_operaciones(self):
        from notificaciones.models import Notification
        self.nuevo(adicionales=[{'monto': 700}])
        d = self.datos('presupuestos', 'PRE-0001')
        Registro.objects.filter(tabla='presupuestos', rid='PRE-0001').update(datos={**d, 'estado': 'ENVIADO'})  # sin enviado_por
        self.assertEqual(self.parchar('FINANZAS', 'presupuestos', 'PRE-0001', {'estado': 'APROBADO'}).status_code, 200)
        self.assertEqual({n.usuario_destino.role for n in Notification.objects.filter(mensaje__contains='aprobó el presupuesto')}, {'OPERACIONES'})

    def test_margen_bajo_solo_lo_aprueba_la_gerencia(self):
        self.nuevo(adicionales=[{'monto': 950}])  # margen 5 %
        self.parchar('FINANZAS', 'presupuestos', 'PRE-0001', {'estado': 'ENVIADO'})
        self.assertEqual(self.parchar('FINANZAS', 'presupuestos', 'PRE-0001', {'estado': 'APROBADO'}).status_code, 403)
        self.assertEqual(self.parchar('ADMIN', 'presupuestos', 'PRE-0001', {'estado': 'APROBADO'}).status_code, 200)

    def test_operaciones_no_aprueba_y_rechazo_exige_motivo(self):
        self.nuevo()
        self.parchar('FINANZAS', 'presupuestos', 'PRE-0001', {'estado': 'ENVIADO'})
        self.assertEqual(self.parchar('OPERACIONES', 'presupuestos', 'PRE-0001', {'estado': 'APROBADO'}).status_code, 403)
        self.assertEqual(self.parchar('FINANZAS', 'presupuestos', 'PRE-0001', {'estado': 'RECHAZADO'}).status_code, 422)
        self.assertEqual(self.parchar('FINANZAS', 'presupuestos', 'PRE-0001', {'estado': 'RECHAZADO', 'motivo_rechazo': 'precio'}).status_code, 200)

    def test_datos_invalidos_rechazados(self):
        self.assertEqual(self.insertar('FINANZAS', 'presupuestos', {'id': 'PRE-0001', **self.pres, 'cliente_id': 'CLI-999'}).status_code, 422)
        self.assertEqual(self.insertar('FINANZAS', 'presupuestos', {'id': 'PRE-0001', **self.pres, 'precio_venta_neto': -1}).status_code, 422)


class ObraTests(Negocio):
    def fila(self, **extra):
        return {'id': 'OB-0003', 'nombre': 'Nueva', 'cliente_id': 'CLI-001', 'tipo': 'INSTALACION', 'presupuesto_id': None,
                'ubicacion': {'lat': -36.6, 'lng': -72.1, 'radio_m': 150}, **extra}

    def test_instalacion_exige_presupuesto_aprobado(self):
        self.assertEqual(self.insertar('OPERACIONES', 'obras', self.fila()).status_code, 422)
        crear('presupuestos', 'PRE-0001', estado='ENVIADO')
        self.assertEqual(self.insertar('OPERACIONES', 'obras', self.fila(presupuesto_id='PRE-0001')).status_code, 422)

    def test_emergencia_cu30_y_estado_inicial_forzado(self):
        r = self.insertar('OPERACIONES', 'obras', self.fila(tipo='EMERGENCIA', estado='FINALIZADA', tecnicos=['T-99'], supervisor_id='U-999'))
        self.assertEqual(r.status_code, 200, r.content)
        d = self.datos('obras', 'OB-0003')
        self.assertEqual((d['estado'], d['es_emergencia_sin_presupuesto'], d['tecnicos'], d['supervisor_id']),
                         ('PLANIFICADA', True, [], uid(self.users['OPERACIONES'])))
        self.assertEqual(self.insertar('FINANZAS', 'obras', {**self.fila(tipo='GARANTIA'), 'id': 'OB-0004'}).status_code, 403)

    def test_no_se_finaliza_sin_cumplir_el_cierre(self):
        self.assertEqual(self.parchar('ADMIN', 'obras', 'OB-0001', {'estado': 'FINALIZADA'}).status_code, 422)
        self.assertEqual(self.parchar('FINANZAS', 'obras', 'OB-0001', {'estado': 'FINALIZADA'}).status_code, 403)  # Finanzas no cierra obras

    def test_finaliza_cuando_se_cumplen_los_seis_requisitos(self):
        crear('presupuestos', 'PRE-0001', estado='APROBADO')
        Registro.objects.filter(tabla='obras', rid='OB-0001').update(datos={
            'nombre': 'x', 'tecnicos': ['T-01'], 'estado': 'EN_CURSO', 'presupuesto_id': 'PRE-0001', 'sobrantes_conciliados': True, 'pendientes_sync': 0})
        Registro.objects.filter(tabla='hojas', rid='HS-0001').update(datos={
            'obra_id': 'OB-0001', 'tecnico_id': 'T-01', 'estado': 'APROBADA', 'horas_trabajadas': 8, 'costo_hora_hombre': 9000})
        r = self.parchar('ADMIN', 'obras', 'OB-0001', {'estado': 'FINALIZADA', 'fecha_cierre': '1999-01-01'})
        self.assertEqual(r.status_code, 200, r.content)
        self.assertNotEqual(self.datos('obras', 'OB-0001')['fecha_cierre'], '1999-01-01')

    def test_asignar_tecnicos_valida_fichas(self):
        self.assertEqual(self.parchar('OPERACIONES', 'obras', 'OB-0001', {'tecnicos': ['T-01', 'T-99']}).status_code, 422)
        self.assertEqual(self.parchar('OPERACIONES', 'obras', 'OB-0001', {'tecnicos': ['T-01', 'T-02']}).status_code, 200)
        self.assertEqual(self.parchar('RRHH', 'obras', 'OB-0001', {'tecnicos': ['T-02']}).status_code, 403)


class HojaTests(Negocio):
    def hoja(self, **extra):
        return {'id': 'HS-0003', 'client_id': 'c1', 'obra_id': 'OB-0001', 'tecnico_id': 'T-02', 'fecha': '1999-01-01T00:00:00', 'estado': 'APROBADA',
                'costo_hora_hombre': 1, 'auditoria': {'x': 1}, 'horas_trabajadas': 8, 'firma_cliente': True,
                'checklist_json': {'presion_psi': 98, 'amperaje_a': 18, 'fugas': 'SIN_FUGAS', 'temperatura_c': -18, 'limpieza': 'OK'},
                'fotos': [{'id': 'F1', 'lat': -36.6, 'lng': -72.1, 'simulado': False}, {'id': 'F2', 'lat': -36.6, 'lng': -72.1, 'simulado': False}],
                'materiales': [], 'vehiculo_id': None, 'km_salida': None, 'km_regreso': None, **extra}

    def test_el_servidor_fija_autor_fecha_estado_y_tarifa(self):
        r = self.insertar('TECNICO', 'hojas', self.hoja())
        self.assertEqual(r.status_code, 200, r.content)
        d = self.datos('hojas', 'HS-0003')
        self.assertEqual((d['tecnico_id'], d['estado'], d['costo_hora_hombre'], d['auditoria']), ('T-01', 'ENVIADA', 9000, None))
        self.assertNotEqual(d['fecha'][:4], '1999')

    def test_validaciones(self):
        casos = {
            'checklist incompleto': self.hoja(checklist_json={'presion_psi': 98}),
            'sin horas': self.hoja(horas_trabajadas=0),
            'demasiadas horas': self.hoja(horas_trabajadas=17),
            'pocas fotos': self.hoja(fotos=[{'id': 'F1', 'simulado': False}]),
            'foto con GPS simulado': self.hoja(fotos=[{'id': 'F1', 'simulado': True}, {'id': 'F2', 'simulado': False}]),
            'sin firma': self.hoja(firma_cliente=False),
            'obra ajena': self.hoja(obra_id='OB-0002'),
            'vehiculo en taller': self.hoja(vehiculo_id='VH-02', km_salida=100, km_regreso=200),
            'km invalido': self.hoja(vehiculo_id='VH-01', km_salida=200, km_regreso=100),
            'km desproporcionado': self.hoja(vehiculo_id='VH-01', km_salida=100, km_regreso=99999),
        }
        for nombre, fila in casos.items():
            self.assertIn(self.insertar('TECNICO', 'hojas', fila).status_code, (403, 422), nombre)
        self.assertEqual(Registro.objects.filter(tabla='hojas').count(), 2)  # solo las 2 del setUp

    def test_solo_el_tecnico_envia_y_solo_operaciones_audita(self):
        self.assertEqual(self.insertar('OPERACIONES', 'hojas', self.hoja()).status_code, 403)
        self.assertEqual(self.parchar('TECNICO', 'hojas', 'HS-0001', {'estado': 'APROBADA'}).status_code, 403)
        self.assertEqual(self.parchar('OPERACIONES', 'hojas', 'HS-0001', {'estado': 'DEVUELTA'}).status_code, 422)
        r = self.parchar('OPERACIONES', 'hojas', 'HS-0001', {'estado': 'APROBADA', 'auditoria': {'usuario_id': 'U-999', 'observaciones': 'ok'}})
        self.assertEqual(r.status_code, 200)
        self.assertEqual(self.datos('hojas', 'HS-0001')['auditoria']['usuario_id'], uid(self.users['OPERACIONES']))
        self.assertEqual(self.parchar('OPERACIONES', 'hojas', 'HS-0001', {'estado': 'DEVUELTA'}).status_code, 409)


class RetiroYComprasTests(Negocio):
    def test_retiro_valida_obra_items_y_estado(self):
        base = {'id': 'SR-0001', 'obra_id': 'OB-0001', 'tecnico_id': 'T-02', 'estado': 'ENTREGADA', 'items': [{'articulo_id': 'ART-001', 'cantidad': 3}]}
        self.assertEqual(self.insertar('TECNICO', 'retiros', {**base, 'obra_id': 'OB-0002'}).status_code, 403)
        self.assertEqual(self.insertar('TECNICO', 'retiros', {**base, 'items': [{'articulo_id': 'ART-001', 'cantidad': 0}]}).status_code, 422)
        self.assertEqual(self.insertar('TECNICO', 'retiros', base).status_code, 200)
        d = self.datos('retiros', 'SR-0001')
        self.assertEqual((d['estado'], d['tecnico_id']), ('PENDIENTE', 'T-01'))

    def test_entregar_genera_salidas_exactas(self):
        self.insertar('TECNICO', 'retiros', {'id': 'SR-0001', 'obra_id': 'OB-0001', 'items': [{'articulo_id': 'ART-001', 'cantidad': 3}]})
        self.lote('JEFE_BODEGA', *self.compra(1, 10))
        self.assertEqual(self.parchar('JEFE_BODEGA', 'retiros', 'SR-0001', {'estado': 'ENTREGADA', 'movimientos': []}).status_code, 422)
        salida = self.mov('MOV-000002', 'SALIDA_RETIRO', 3, referencia='Retiro SR-0001')
        r = self.lote('JEFE_BODEGA', salida, {'op': 'patch', 'tabla': 'retiros', 'id': 'SR-0001',
                                              'cambios': {'estado': 'ENTREGADA', 'movimientos': ['MOV-000002']}})
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(self.parchar('JEFE_BODEGA', 'retiros', 'SR-0001', {'estado': 'RECHAZADA', 'motivo_rechazo': 'x'}).status_code, 409)

    def test_factura_totales_los_calcula_el_servidor(self):
        fac = {'id': 'FC-0001', 'numero': '1', 'proveedor_id': 'PRV-001', 'fecha': '2026-11-05', 'descuentos': [10, 0, 0],
               'items': [{'articulo_id': 'ART-001', 'cantidad': 10, 'precio_lista': 1000}], 'neto': 1, 'iva': 1, 'total': 1}
        entrada = self.mov('MOV-000001', cantidad=10, costo_unitario=900, referencia='FC-0001')
        r = self.lote('JEFE_BODEGA', {'op': 'insert', 'tabla': 'facturas', 'fila': fac}, entrada)
        self.assertEqual(r.status_code, 200, r.content)
        d = self.datos('facturas', 'FC-0001')
        self.assertEqual((d['neto'], d['iva'], d['total']), (9000, 1710, 10710))

    def test_factura_duplicada_y_descuentos_invalidos(self):
        self.lote('JEFE_BODEGA', *self.compra(1))
        dup = {'op': 'insert', 'tabla': 'facturas', 'fila': {'id': 'FC-0002', 'numero': 'N1', 'proveedor_id': 'PRV-001',
                                                              'items': [{'articulo_id': 'ART-001', 'cantidad': 1, 'precio_lista': 5}]}}
        self.assertEqual(self.lote('JEFE_BODEGA', dup).status_code, 409)
        mucho = {**dup, 'fila': {**dup['fila'], 'numero': 'N2', 'descuentos': [5, 5, 5, 5]}}
        self.assertEqual(self.lote('JEFE_BODEGA', mucho).status_code, 422)

    def test_nota_de_credito_no_excede_la_factura(self):
        self.lote('JEFE_BODEGA', *self.compra(1, 10, 1000))  # neto 10.000
        nc = lambda n, neto: {'op': 'insert', 'tabla': 'notas_credito', 'fila': {
            'id': f'NC-{n:04d}', 'factura_id': 'FC-0001', 'numero': str(n), 'neto': neto, 'motivo': 'bonificación', 'total': 1}}
        self.assertEqual(self.lote('JEFE_BODEGA', nc(1, 6000)).status_code, 200)
        self.assertEqual(self.lote('JEFE_BODEGA', nc(2, 6000)).status_code, 422)
        self.assertEqual(self.datos('notas_credito', 'NC-0001')['total'], 7140)


class BodegaFlujoTests(Negocio):
    """Recepción directa, picking con escáner, reversa de salidas y reglas de stock."""

    def stock(self):
        movs = [r.datos for r in Registro.objects.filter(tabla='cardex')]
        return sum(m['signo'] * m['cantidad'] for m in movs)

    def test_recepcion_directa_exige_permiso_documento_y_costo_vigente(self):
        ok = self.mov('MOV-000001', 'ENTRADA_RECEPCION', 6, referencia='Guía 4521')
        self.assertEqual(self.lote('TECNICO', ok).status_code, 403)
        self.assertEqual(self.lote('AUDITOR', ok).status_code, 403)
        self.assertEqual(self.lote('OPERACIONES', ok).status_code, 403)  # el Jefe de Operaciones no opera la bodega
        sin_doc = self.mov('MOV-000001', 'ENTRADA_RECEPCION', 6, referencia=' ')
        self.assertEqual(self.lote('JEFE_BODEGA', sin_doc).status_code, 422)
        otro_costo = self.mov('MOV-000001', 'ENTRADA_RECEPCION', 6, referencia='Guía 4521', costo_unitario=1)
        self.assertEqual(self.lote('JEFE_BODEGA', otro_costo).status_code, 422)
        con_obra = self.mov('MOV-000001', 'ENTRADA_RECEPCION', 6, referencia='Guía 4521', obra_id='OB-0001')
        self.assertEqual(self.lote('JEFE_BODEGA', con_obra).status_code, 422)
        self.assertEqual(self.lote('JEFE_BODEGA', ok).status_code, 200)
        self.assertEqual(self.stock(), 6)

    def test_entrega_con_escaner_genera_salida_retiro_y_se_reversa_con_entrada_reversa(self):
        self.insertar('TECNICO', 'retiros', {'id': 'SR-0001', 'obra_id': 'OB-0001', 'items': [{'articulo_id': 'ART-001', 'cantidad': 4}]})
        self.lote('JEFE_BODEGA', self.mov('MOV-000001', 'ENTRADA_RECEPCION', 10, referencia='Guía 1'))
        # lo escaneado se reparte en dos movimientos (p. ej. dos lotes) y suma lo pedido
        a = self.mov('MOV-000002', 'SALIDA_RETIRO', 3, referencia='Retiro SR-0001')
        b = self.mov('MOV-000003', 'SALIDA_RETIRO', 1, referencia='Retiro SR-0001')
        patch = {'op': 'patch', 'tabla': 'retiros', 'id': 'SR-0001', 'cambios': {'estado': 'ENTREGADA', 'movimientos': ['MOV-000002', 'MOV-000003']}}
        self.assertEqual(self.lote('JEFE_BODEGA', a, patch).status_code, 422)  # falta una unidad
        self.assertEqual(self.lote('JEFE_BODEGA', a, b, patch).status_code, 200)
        self.assertEqual(self.stock(), 6)
        # reversa: una salida solo se reversa con ENTRADA_REVERSA, con nota y referenciando el original
        mala = self.mov('MOV-000004', 'REVERSA', 3, signo=1, reversa_de='MOV-000002', referencia='entregado por error')
        self.assertEqual(self.lote('JEFE_BODEGA', mala).status_code, 422)
        sin_nota = self.mov('MOV-000004', 'ENTRADA_REVERSA', 3, reversa_de='MOV-000002', referencia='no')
        self.assertEqual(self.lote('JEFE_BODEGA', sin_nota).status_code, 422)
        buena = self.mov('MOV-000004', 'ENTRADA_REVERSA', 3, reversa_de='MOV-000002', referencia='entregado por error', obra_id='OB-0001')
        self.assertEqual(self.lote('TECNICO', buena).status_code, 403)
        self.assertEqual(self.lote('JEFE_BODEGA', buena).status_code, 200)
        self.assertEqual(self.stock(), 9)
        d = self.datos('cardex', 'MOV-000004')
        self.assertEqual((d['tipo'], d['reversa_de'], d['referencia']), ('ENTRADA_REVERSA', 'MOV-000002', 'entregado por error'))
        otra = self.mov('MOV-000005', 'ENTRADA_REVERSA', 3, reversa_de='MOV-000002', referencia='segunda vez', obra_id='OB-0001')
        self.assertEqual(self.lote('JEFE_BODEGA', otra).status_code, 422)  # una salida solo se reversa una vez

    def test_una_entrada_reversa_no_puede_reversar_una_entrada(self):
        self.lote('JEFE_BODEGA', self.mov('MOV-000001', 'ENTRADA_RECEPCION', 5, referencia='Guía 1'))
        mala = self.mov('MOV-000002', 'ENTRADA_REVERSA', 5, reversa_de='MOV-000001', referencia='error de digitación')
        self.assertEqual(self.lote('JEFE_BODEGA', mala).status_code, 422)

    def test_reglas_de_stock_del_articulo(self):
        cambiar = lambda **c: self.parchar('JEFE_BODEGA', 'articulos', 'ART-001', c)
        self.assertEqual(cambiar(stock_minimo=10, stock_minimo_critico=4, stock_maximo=50).status_code, 200)
        d = self.datos('articulos', 'ART-001')
        self.assertEqual((d['stock_minimo'], d['stock_minimo_critico'], d['stock_maximo']), (10, 4, 50))
        self.assertEqual(cambiar(stock_minimo_critico=11).status_code, 422)  # crítico > mínimo
        self.assertEqual(cambiar(stock_maximo=5).status_code, 422)  # máximo < mínimo
        self.assertEqual(cambiar(stock_maximo=-1).status_code, 422)
        self.assertEqual(cambiar(stock_maximo=None).status_code, 200)  # vacío = sin tope
        self.assertEqual(self.datos('articulos', 'ART-001')['stock_maximo'], 0)
        self.assertEqual(self.parchar('TECNICO', 'articulos', 'ART-001', {'stock_maximo': 9}).status_code, 403)

    def test_el_jefe_de_operaciones_no_opera_el_inventario(self):
        self.lote('JEFE_BODEGA', self.mov('MOV-000001', 'ENTRADA_RECEPCION', 10, referencia='Guía 1'))
        for op in (self.mov('MOV-000002', 'SALIDA_OBRA', 1), self.mov('MOV-000002', 'SALIDA_RETIRO', 1, referencia='Retiro SR-0001')):
            self.assertEqual(self.lote('OPERACIONES', op).status_code, 403)
        self.assertEqual(self.parchar('OPERACIONES', 'articulos', 'ART-001', {'stock_maximo': 9}).status_code, 403)
        # pero sí puede consultar el inventario (lo necesita para armar presupuestos y revisar obras)
        self.assertGreater(len(self.snap('OPERACIONES')['articulos']), 0)
        self.assertGreater(len(self.snap('JEFE_BODEGA')['articulos']), 0)


class RentabilidadTests(Negocio):
    def test_el_servidor_calcula_costo_total_y_margen_y_los_actualiza_con_el_kardex(self):
        crear('presupuestos', 'PRE-0050', titulo='P', cliente_id='CLI-001', estado='ENVIADO', precio_venta_neto=10000,
              materiales=[{'articulo_id': 'ART-001', 'cantidad': 2, 'costo_unitario': 1000}],
              mano_obra=[{'horas': 2, 'costo_hora_hombre': 1500}], adicionales=[{'monto': 500}])
        fila = next(p for p in self.snap('FINANZAS')['presupuestos'] if p['id'] == 'PRE-0050')
        self.assertEqual((fila['costo_total'], fila['margen_ganancia']), (5500, 45.0))  # 2.000 + 3.000 + 500
        self.assertEqual((fila['costo_total_actual'], fila['margen_actual']), (5500, 45.0))
        # el artículo sube de costo (nueva compra): el margen «actual» baja, el cotizado queda
        art = Registro.objects.get(tabla='articulos', rid='ART-001')
        art.datos = {**art.datos, 'costo_unitario': 4000}; art.save()
        fila = next(p for p in self.snap('FINANZAS')['presupuestos'] if p['id'] == 'PRE-0050')
        self.assertEqual((fila['costo_total'], fila['margen_ganancia']), (5500, 45.0))
        self.assertEqual((fila['costo_total_actual'], fila['margen_actual']), (11500, -15.0))

    def test_quien_no_ve_costos_no_recibe_costo_ni_margen(self):
        crear('presupuestos', 'PRE-0051', titulo='P', cliente_id='CLI-001', estado='ENVIADO', precio_venta_neto=10000, materiales=[], mano_obra=[], adicionales=[])
        for rol in ('JEFE_BODEGA', 'RRHH'):
            self.assertEqual(self.snap(rol)['presupuestos'], [])
        fila = next(p for p in self.snap('COMERCIAL')['presupuestos'] if p['id'] == 'PRE-0051')
        self.assertIn('margen_ganancia', fila)  # el Ejecutivo Comercial sí ve costos

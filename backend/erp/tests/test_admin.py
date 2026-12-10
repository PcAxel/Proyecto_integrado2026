from django.contrib.auth import get_user_model
from django.test import TestCase

from erp.models import Registro

from .test_erp import crear

VISTAS = ['articulo', 'movimientocardex', 'recepcionbodega', 'obra', 'presupuesto', 'ordencompra', 'facturacompra', 'hojaservicio', 'logauditoria']


class AdminTablasERPTests(TestCase):
    def setUp(self):
        self.client.force_login(get_user_model().objects.create_superuser('ti@fyag.cl', 'clave-segura-123'))
        crear('articulos', 'ART-001', sku='REF-1', nombre='Gas R404A', categoria='Ref', unidad='un', stock_minimo=5, activo=True)
        crear('cardex', 'MOV-000001', tipo='ENTRADA_COMPRA', articulo_id='ART-001', cantidad=10, signo=1, fecha='2026-10-01T08:00:00')
        crear('cardex', 'MOV-000002', tipo='SALIDA_OBRA', articulo_id='ART-001', cantidad=3, signo=-1, obra_id='OB-0001', fecha='2026-10-02T08:00:00')
        crear('cardex', 'MOV-000003', tipo='ENTRADA_RECEPCION', articulo_id='ART-001', cantidad=2, signo=1, referencia='GD-77', fecha='2026-10-03T08:00:00')
        crear('obras', 'OB-0001', nombre='Cámara 3', estado='EN_CURSO', es_emergencia_sin_presupuesto=False)
        crear('obras', 'OB-0002', nombre='Falla compresor', estado='PLANIFICADA', es_emergencia_sin_presupuesto=True)
        crear('auditoria', 'LOG-000001', accion='CREAR_CU30', entidad='Obra', entidad_id='OB-0002', rol='SUPERVISOR')

    def lista(self, vista, **params):
        r = self.client.get(f'/admin/erp/{vista}/', params)
        self.assertEqual(r.status_code, 200, vista)
        return r

    def test_cada_tabla_tiene_su_vista_y_solo_muestra_sus_filas(self):
        for vista in VISTAS:
            self.lista(vista)
        self.assertEqual(self.lista('movimientocardex').context['cl'].result_count, 3)
        self.assertEqual([r.rid for r in self.lista('recepcionbodega').context['cl'].result_list], ['MOV-000003'])
        self.assertEqual(self.lista('obra').context['cl'].result_count, 2)

    def test_lo_mas_reciente_primero_y_stock_calculado_desde_el_cardex(self):
        self.assertEqual(self.lista('movimientocardex').context['cl'].result_list[0].rid, 'MOV-000003')
        self.assertContains(self.lista('articulo'), '<td class="field-stock_actual">9</td>', html=True)  # 10 - 3 + 2

    def test_filtro_de_emergencias_cu30_compara_booleanos(self):
        r = self.lista('obra', es_emergencia_sin_presupuesto='true')
        self.assertEqual([o.rid for o in r.context['cl'].result_list], ['OB-0002'])

    def test_el_admin_no_agrega_edita_ni_borra(self):
        mov = Registro.objects.get(rid='MOV-000001')
        self.assertEqual(self.client.get('/admin/erp/movimientocardex/add/').status_code, 403)
        self.assertEqual(self.client.post(f'/admin/erp/movimientocardex/{mov.pk}/delete/', {'post': 'yes'}).status_code, 403)
        self.assertEqual(self.client.post(f'/admin/erp/movimientocardex/{mov.pk}/change/', {}).status_code, 403)
        self.assertTrue(Registro.objects.filter(pk=mov.pk).exists())

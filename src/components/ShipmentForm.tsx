import { btnPrimary, input, label } from '@/components/styles';

const STATUSES = ['preparing', 'in_transit', 'at_customs', 'cleared', 'delivered'] as const;

export interface ShipmentValues {
  id?: string;
  status?: string;
  carrier?: string | null;
  tracking_number?: string | null;
  container_no?: string | null;
  port_of_origin?: string | null;
  etd?: string | null;
  eta?: string | null;
  freight_cost?: number;
  customs_cost?: number;
  customs_cleared_at?: string | null;
  delivered_at?: string | null;
}

export function ShipmentForm({
  action,
  poId,
  values = {},
  canEditCosts,
  t,
}: {
  action: (fd: FormData) => Promise<void>;
  poId: string;
  values?: ShipmentValues;
  canEditCosts: boolean;
  t: (key: string) => string;
}) {
  return (
    <form action={action} className="grid gap-3 md:grid-cols-4">
      <input type="hidden" name="purchase_order_id" value={poId} />
      {values.id && <input type="hidden" name="id" value={values.id} />}
      <div>
        <label className={label}>{t('common.status')}</label>
        <select name="status" defaultValue={values.status ?? 'preparing'} className={input}>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {t(`status.${s}`)}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className={label}>{t('shipment.carrier')}</label>
        <input name="carrier" defaultValue={values.carrier ?? ''} className={input} />
      </div>
      <div>
        <label className={label}>{t('shipment.tracking')}</label>
        <input name="tracking_number" defaultValue={values.tracking_number ?? ''} className={input} />
      </div>
      <div>
        <label className={label}>{t('shipment.container')}</label>
        <input name="container_no" defaultValue={values.container_no ?? ''} className={input} />
      </div>
      <div>
        <label className={label}>{t('shipment.origin')}</label>
        <input name="port_of_origin" defaultValue={values.port_of_origin ?? ''} className={input} />
      </div>
      <div>
        <label className={label}>{t('shipment.etd')}</label>
        <input type="date" name="etd" defaultValue={values.etd ?? ''} className={input} />
      </div>
      <div>
        <label className={label}>{t('shipment.eta')}</label>
        <input type="date" name="eta" defaultValue={values.eta ?? ''} className={input} />
      </div>
      <div>
        <label className={label}>{t('shipment.clearedAt')}</label>
        <input type="date" name="customs_cleared_at" defaultValue={values.customs_cleared_at ?? ''} className={input} />
      </div>
      <div>
        <label className={label}>{t('shipment.deliveredAt')}</label>
        <input type="date" name="delivered_at" defaultValue={values.delivered_at ?? ''} className={input} />
      </div>
      {canEditCosts && (
        <>
          <div>
            <label className={label}>{t('shipment.freight')}</label>
            <input type="number" step="0.01" min="0" name="freight_cost" defaultValue={values.freight_cost ?? 0} className={input} />
          </div>
          <div>
            <label className={label}>{t('shipment.customs')}</label>
            <input type="number" step="0.01" min="0" name="customs_cost" defaultValue={values.customs_cost ?? 0} className={input} />
          </div>
        </>
      )}
      <div className="flex items-end">
        <button type="submit" className={btnPrimary + ' w-full'}>
          {t('common.save')}
        </button>
      </div>
    </form>
  );
}

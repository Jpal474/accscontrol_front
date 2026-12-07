import { of } from 'rxjs';
import { CatalogRequest } from '../../shared/interfaces/catalogs.interface';

export function productCatalogOptions(
  records: readonly { id: string; name: string }[],
  query: CatalogRequest,
) {
  const { page, pageSize } = query;
  const term = (query.search ?? '').trim().toLocaleLowerCase('es');
  const options = records.filter(record => record.name.toLocaleLowerCase('es').includes(term));
  const offset = (page - 1) * pageSize;
  return of({
    success: true,
    timestamp: '',
    data: options.slice(offset, offset + pageSize).map(({ id, name }) => ({ id, value: name })),
    meta: { page, pageSize, total: options.length, totalPages: Math.ceil(options.length / pageSize) },
  });
}

export function productCatalogOption(records: readonly { id: string; name: string }[], id: string) {
  const record = records.find(item => item.id === id);
  return record && { id: record.id, value: record.name };
}

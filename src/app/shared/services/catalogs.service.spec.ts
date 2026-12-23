import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { CatalogsService } from './catalogs.service';

describe('CatalogsService', () => {
  let service: CatalogsService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(CatalogsService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});

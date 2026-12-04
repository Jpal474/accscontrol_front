import { personalNameWithoutNumbers } from '../../../shared/forms/personal-name.validator';
import { InputComponent } from '../../../shared/components/input/input.component';
import { Component, inject, signal, viewChild, OnInit } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { SkeletonComponent } from '../../../shared/components/skeleton/skeleton.component';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { ToastService } from '../../../shared/services/toast.service';
import { StaffService } from '../../services/staff.service';
import {
  RegisterStaffInterface,
  StoreStaffItem,
} from '../../interfaces/staff.interface';
import { CatalogSelectComponent } from '../../../shared/components/catalog-select/catalog-select.component';
import { CatalogsService } from '../../../shared/services/catalogs.service';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { CatalogRequest } from '../../../shared/interfaces/catalogs.interface';
import { translateRoleName } from '../../../shared/i18n/roles.es';
import { SelectedStoreService } from '../../../shared/services/selected-store.service';
import { RoutesService } from '../../../shared/services/routes.service';

@Component({
  selector: 'app-register-staff',
  standalone: true,
  imports: [InputComponent,
    ReactiveFormsModule,
    PageHeaderComponent,
    SkeletonComponent,
    ConfirmDialogComponent,
    CatalogSelectComponent,
    RouterLink,
  ],
  templateUrl: './register-staff.component.html',
  styleUrl: './register-staff.component.scss',
})
export class RegisterStaffComponent implements OnInit {
  readonly selectedStore = inject(SelectedStoreService);
  readonly staffListRoute = inject(RoutesService).routes.app.staff.list;
  private readonly fb = inject(FormBuilder);
  private readonly staffService = inject(StaffService);
  private readonly toastService = inject(ToastService);
  private readonly catalogService = inject(CatalogsService);
  private readonly route = inject(ActivatedRoute);
  readonly loading = signal(false);
  readonly failed = signal(false);
  readonly busy = signal(false);
  readonly registered = signal(false);
  readonly memberId = signal<string | null>(null);
  readonly error = signal('');
  readonly dialog = viewChild.required(ConfirmDialogComponent);

  readonly form = this.fb.nonNullable.group({
    name: [
      '',
      [Validators.required, personalNameWithoutNumbers, Validators.minLength(2), Validators.maxLength(100)],
    ],
    lastName: [
      '',
      [Validators.required, personalNameWithoutNumbers, Validators.minLength(2), Validators.maxLength(200)],
    ],
    email: ['', [Validators.required, Validators.email]],
    roleId: ['', [Validators.required]],
  });

  readonly editing = signal<StoreStaffItem | null>(null);

  ngOnInit() {
    const id = this.route.snapshot.paramMap.get('staffId');
    if (id) {
      this.memberId.set(id);
      this.loadStaffData(id);
    }
  }

  private loadStaffData(id: string) {
    this.busy.set(true);
    this.staffService.getStaffMemberById(id).subscribe({
      next: (response) => {
        this.startEditing(response.data);
        this.busy.set(false);
      },
      error: () => {
        this.error.set('No se pudieron cargar los datos de la tienda.');
        this.busy.set(false);
      },
    });
  }
  readonly fetchRoles = (query: CatalogRequest) => this.catalogService.getRoles(query).pipe(
    map(response => ({
      ...response,
      data: response.data.map(role => ({ ...role, value: translateRoleName(role.value) })),
    })),
  );

  startEditing(member: StoreStaffItem) {
    this.editing.set(member);

    this.form.patchValue({
      name: member.user.name,
      lastName: member.user.lastName,
      email: member.user.email,
      roleId: member.role.id,
    });
  }

  cancel() {
    this.editing.set(null);
    this.form.reset({
      name: '',
      lastName: '',
      email: '',
      roleId: '',
    });
  }

  onSubmit() {
    if (this.busy()) return;
    this.error.set('');
    if (!this.selectedStore.selectedStoreId()) {
      this.error.set('Selecciona una tienda en el menú superior antes de registrar personal.');
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.busy.set(true);
    const formValues: RegisterStaffInterface = this.form.getRawValue();
    const isEditing = !!this.editing();

    const request$ = isEditing
      ? this.staffService.updateStaff(this.editing()!.id, formValues)
      : this.staffService.createStaff(formValues);

    request$.subscribe({
      next: () => {
        !isEditing ? this.registered.set(true) : this.registered.set(false);
        this.toastService.show(
          isEditing
            ? 'Asignación actualizada correctamente'
            : 'Personal registrado exitosamente',
          'success',
        );
        this.cancel();
      },
      error: (err) => {
        console.error('Error al procesar la solicitud de staff:', err);
        const message = err.error?.message || err.message || 'Ocurrió un error inesperado.';
        this.error.set(Array.isArray(message) ? message.join(' ') : message);
        this.toastService.show(
          this.error(),
          'error',
        );
        this.busy.set(false);
      },
      complete: () => {
        this.busy.set(false);
      },
    });
  }
}

import { TranslationService } from '@/core/i18n/translation.service';
import { Component, OnInit, inject } from '@angular/core';
import { UtilityService } from 'src/app/layout/service/utility.service';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { DropdownModule } from 'primeng/dropdown';
import { ChipsModule } from 'primeng/chips';
import { ConfigService } from '@/pages/master/config/config.service';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { environment } from 'src/environment/environment';
import { CommonFunctionService } from 'src/app/shared/services/common-function.service';
import { CheckboxModule } from 'primeng/checkbox';
import { primeNgModules } from '@/importPrimeNg';
import { GlobalService } from '../../global.service';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { QUICK_CODE_ENDPOINTS } from '@/apiEndPoint';

@Component({
  selector: 'app-uom-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    InputTextModule,
    ButtonModule,
    DropdownModule,
    CheckboxModule,
    ChipsModule,
    primeNgModules,
    LazyDropdownComponent
  ],
  templateUrl: './uom-form.component.html',
  styleUrl: './uom-form.component.scss'
})

export class UomFormComponent implements OnInit {
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  private utilityService = new UtilityService();
  editForm!: FormGroup;
  addEditType: 'Save' | 'Update' = 'Save';
  tabularFieldData: { [key: string]: any[] } = {};
  isReadOnly = false;
  chipOptions: any[] = [];
  clientId: number | string = '';
  selectedData: any = null;
  typeEndpoint = QUICK_CODE_ENDPOINTS.GET_ALL;
  selectedTypeOption: any = null;

  get typePayload(): any {
    return {
      filters: { codeType: 'UOMType' },
      sortBy: 'codeValue',
      sortOrder: 'asc'
    };
  }

  constructor(
    private fb: FormBuilder,
    private route: ActivatedRoute,
    private router: Router,
    private configService: ConfigService,
    private http: HttpClient,
    private commonFunctionService: CommonFunctionService,
    private globalService: GlobalService,
  ) { this.clientId = this.commonFunctionService.getCurrentUserClientId() || '' }

  ngOnInit(): void {
    this.editForm = this.fb.group({
      typeId: [null, Validators.required],
      description: [''],
      options: [[], Validators.required]
    });

    const state = window.history.state;
    this.selectedData = state?.row || null;
    if (state && state.row) {
      this.addEditType = 'Update';
      this.globalService.detailUom(state.row.id, {
        include: {
          type: { select: { id: true, codeValue: true } }
        }
      }).subscribe((res: any) => {
        const data = res?.data?.data || {};
        this.editForm.patchValue({
          typeId: data.typeId || null,
          description: data.description || '',
          options: data.options || []
        });
        if (data.typeId) {
          this.selectedTypeOption = {
            id: data.typeId,
            codeValue: data.type?.codeValue || ''
          };
        }

        this.selectedData = data?.optionDetails?.length ? data : this.selectedData;

        let readonlyValues: any = [];

        this.selectedData?.optionDetails?.forEach((option: any) => {
          if (this.clientId === 1000 && option.isOwnClientData) {
            readonlyValues.push(option?.option);
          } else if (this.clientId !== 1000 && option.isSuperAdminData) {
            readonlyValues.push(option?.option);
          }
        });

        this.chipOptions = this.selectedData?.options?.map((val: any) => ({
          value: val,
          isReadOnly: readonlyValues.includes(val)
        }));

      });
    } else {
      this.addEditType = 'Save';
    }
    if (state && state.viewOnly) {
      this.isReadOnly = true;
      this.editForm.disable({ emitEvent: false });
    }
  }

  onSubmit() {
    if (this.editForm.valid) {
      this.onUpdateUom();
    }
  }

  onCancel() {
    this.router.navigate(['/masterData/global/uom']);
  }

  onUpdateUom() {
    if (this.editForm.valid) {
      const id = window?.history?.state?.row?.id;
      const data = {
        typeId: this.editForm.value.typeId,
        description: this.editForm.value.description,
        options: this.editForm.value.options || []
      };
      if (id) {
        this.globalService.updateUom(id, data).subscribe({
          next: () => {
            this.router.navigate(['/masterData/global/uom']);
          }
        });
      } else {
        this.globalService.addUom(data).subscribe({
          next: () => {
            this.router.navigate(['/masterData/global/uom']);
          }
        });
      }
    }
  }

  onTypeValueChange(typeId: any): void {
    this.editForm.get('typeId')?.setValue(typeId);
    this.editForm.get('typeId')?.markAsTouched();
  }

  onTypeSelect(option: any): void {
    this.selectedTypeOption = option;
  }
}
import { Component, Input, Output, EventEmitter, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { ProgressBarModule } from 'primeng/progressbar';
import { TooltipModule } from 'primeng/tooltip';

interface Job {
  jobCode: string;
  jobName: { codeValue: string; };
  description?: string;
  instructions?: string;
  isCompleted: boolean;
  completedAt?: Date;
  completedBy?: string;
  notes?: string;
}

interface ServiceJobMap {
  job: Job;
}

interface Service {
  serviceCode: string;
  serviceName: { codeValue: string; };
  serviceJobMap: ServiceJobMap[];
  isExpanded?: boolean;
  progress?: number;
}

@Component({
  selector: 'app-service-jobs-dialog',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    DialogModule,
    ButtonModule,
    CardModule,
    ProgressBarModule,
    TooltipModule
  ],
  template: `
    <p-dialog 
      [(visible)]="visible" 
      header="BR Execution Plan" 
      [modal]="true" 
      [style]="{width: '90vw', height: '90vh'}"
      [maximizable]="true"
      [draggable]="true"
      [resizable]="true"
      [appendTo]="'body'"
      [closable]="true"
      [closeOnEscape]="true"
      styleClass="service-jobs-dialog"
      (onHide)="onDialogHide()"
    >
      <div class="dialog-content">
        <div class="service-jobs-container">
          <!-- Floating Icons -->
          <!-- <i class="pi pi-truck floating-icon icon-1"></i>
          <i class="pi pi-box floating-icon icon-2"></i>
          <i class="pi pi-globe floating-icon icon-3"></i>
          <i class="pi pi-send floating-icon icon-4"></i> -->

          <!-- Summary Cards -->
          <div class="summary-cards">
            <div class="summary-card">
              <div class="card-icon">
                <i class="pi pi-briefcase"></i>
              </div>
              <div class="card-content">
                <span class="card-value">{{ services.length }}</span>
                <span class="card-label">Total Services</span>
              </div>
            </div>
            <div class="summary-card">
              <div class="card-icon">
                <i class="pi pi-list"></i>
              </div>
              <div class="card-content">
                <span class="card-value">{{ getTotalJobs() }}</span>
                <span class="card-label">Total Jobs</span>
              </div>
            </div>
            <div class="summary-card">
              <div class="card-icon">
                <i class="pi pi-check-circle"></i>
              </div>
              <div class="card-content">
                <span class="card-value">{{ getCompletedJobs() }}</span>
                <span class="card-label">Completed Jobs</span>
              </div>
            </div>
            <div class="summary-card">
              <div class="card-icon">
                <i class="pi pi-percentage"></i>
              </div>
              <div class="card-content">
                <span class="card-value">{{ getOverallProgress() }}%</span>
                <span class="card-label">Overall Progress</span>
              </div>
            </div>
          </div>

          <!-- Services List -->
          <div class="services-list">
            <div *ngFor="let service of services; trackBy: trackByServiceCode" class="service-card">
              <div class="service-header" (click)="toggleServiceExpansion(service)">
                <div class="service-info">
                  <div class="service-title">
                    <h4>{{ service.serviceName.codeValue }}</h4>
                    <span class="service-code">{{ service.serviceCode }}</span>
                  </div>
                  <div class="service-status">
                    <span class="status-badge" [class]="getServiceStatusColor(service)">
                      {{ getServiceStatusText(service) }}
                    </span>
                  </div>
                </div>
                <div class="service-progress">
                  <div class="progress-info">
                    <span class="progress-text">{{ service.progress || 0 }}%</span>
                    <span class="jobs-count">{{ service.serviceJobMap.length }} jobs</span>
                  </div>
                  <div class="progress-bar">
                    <div class="progress-fill" [style.width.%]="service.progress || 0"></div>
                  </div>
                </div>
                <div class="service-actions">
                  <button 
                    pButton 
                    type="button" 
                    [icon]="service.isExpanded ? 'pi pi-chevron-up' : 'pi pi-chevron-down'"
                    class="p-button-text p-button-sm"
                    pTooltip="Toggle Details"
                  ></button>
                </div>
              </div>

              <!-- Service Jobs -->
              <div class="service-jobs" *ngIf="service.isExpanded">
                <div class="jobs-header">
                  <h5>Jobs</h5>
                  <span class="jobs-subtitle">Manage individual tasks for this service</span>
                </div>
                <div class="jobs-list">
                  <div *ngFor="let jobMap of service.serviceJobMap; trackBy: trackByJobCode" class="job-item">
                    <div class="job-content">
                      <div class="job-info">
                        <div class="job-title">
                          <span class="job-name">{{ jobMap.job.jobName.codeValue }}</span>
                          <span class="job-code">{{ jobMap.job.jobCode }}</span>
                        </div>
                        <div class="job-description">
                          {{ jobMap.job.description || 'No description available' }}
                        </div>
                      </div>
                      <div class="job-actions">
                        <div class="job-status">
                          <span class="status-indicator" [class]="jobMap.job.isCompleted ? 'completed' : 'pending'">
                            <i class="pi" [class]="jobMap.job.isCompleted ? 'pi-check-circle' : 'pi-clock'"></i>
                            {{ jobMap.job.isCompleted ? 'Completed' : 'Pending' }}
                          </span>
                        </div>
                        <!-- Removed edit buttons - this is now preview-only -->
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <ng-template pTemplate="footer">
        <button 
          pButton 
          type="button" 
          label="Close" 
          class="p-button-secondary"
          (click)="closeDialog()"
        ></button>
      </ng-template>
    </p-dialog>
  `,
  styles: [`
    .dialog-content {
      height: calc(90vh - 120px);
      overflow-y: auto;
      overflow-x: hidden;
    }
    
    :host ::ng-deep .service-jobs-dialog {
      .p-dialog-content {
        padding: 0;
        overflow: hidden;
      }
      
      .p-dialog-header {
        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        color: white;
        border-bottom: none;
        
        .p-dialog-title {
          font-weight: 600;
          font-size: 1.25rem;
        }
        
        .p-dialog-header-icon {
          color: white;
          
          &:hover {
            background-color: rgba(255, 255, 255, 0.1);
          }
        }
      }
      
      .p-dialog-footer {
        background: #f8f9fa;
        border-top: 1px solid #dee2e6;
      }
    }
    
    .service-jobs-container {
      padding: 0.5rem;
      background: #ffffff;
      min-height: 100%;
      position: relative;
      height: auto;

      &::before {
        content: '';
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        background: linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%);
        pointer-events: none;
      }

      // Floating elements
      &::after {
        content: '';
        position: absolute;
        top: 10%;
        right: 5%;
        width: 100px;
        height: 100px;
        background: radial-gradient(circle, rgba(102, 126, 234, 0.1) 0%, transparent 70%);
        border-radius: 50%;
        animation: float 6s ease-in-out infinite;
      }

      .floating-icon {
        position: absolute;
        font-size: 1rem;
        color: rgba(102, 126, 234, 0.2);
        animation: float 4s ease-in-out infinite;
        z-index: 1;

        &.icon-1 {
          top: 15%;
          left: 10%;
          animation-delay: 0s;
        }

        &.icon-2 {
          top: 25%;
          right: 15%;
          animation-delay: 1s;
        }

        &.icon-3 {
          bottom: 20%;
          left: 5%;
          animation-delay: 2s;
        }

        &.icon-4 {
          bottom: 30%;
          right: 10%;
          animation-delay: 3s;
        }
      }

      .summary-cards {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
        gap: 1rem;
        margin-bottom: 1.5rem;
        position: relative;
        z-index: 2;

        .summary-card {
          background: #ffffff;
          border-radius: 12px;
          padding: 1rem;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
          border: 1px solid #e2e8f0;
          transition: all 0.3s ease;
          position: relative;
          overflow: hidden;
          min-height: 100px;
          display: flex;
          flex-direction: column;
          justify-content: center;

          &::before {
            content: '';
            position: absolute;
            top: 0;
            left: -100%;
            width: 100%;
            height: 100%;
            background: linear-gradient(90deg, transparent, rgba(102, 126, 234, 0.1), transparent);
            transition: left 0.4s;
          }

          &:hover {
            transform: translateY(-3px);
            box-shadow: 0 8px 20px rgba(0, 0, 0, 0.1);
            border-color: rgba(102, 126, 234, 0.3);
            
            &::before {
              left: 100%;
            }

            .card-icon i {
              transform: scale(1.1);
            }

            .card-content .card-value {
              transform: scale(1.02);
            }
          }

          .card-icon {
            margin-bottom: 0.5rem;
            text-align: center;
            position: relative;
            z-index: 2;
            
            i {
              font-size: 1.5rem;
              background: linear-gradient(45deg, #667eea, #764ba2);
              -webkit-background-clip: text;
              -webkit-text-fill-color: transparent;
              background-clip: text;
              transition: all 0.3s ease;
              display: inline-block;
            }
          }

          .card-content {
            text-align: center;
            position: relative;
            z-index: 2;

            .card-value {
              display: block;
              font-size: 1.75rem;
              font-weight: 700;
              background: linear-gradient(45deg, #667eea, #764ba2);
              -webkit-background-clip: text;
              -webkit-text-fill-color: transparent;
              background-clip: text;
              margin-bottom: 0.25rem;
              line-height: 1;
              letter-spacing: -0.5px;
              transition: all 0.3s ease;
            }

            .card-label {
              color: #4a5568;
              font-size: 0.7rem;
              font-weight: 600;
              text-transform: uppercase;
              letter-spacing: 0.5px;
            }
          }

          // Individual card variations - subtle
          &:nth-child(1) {
            border-left: 3px solid #667eea;
          }

          &:nth-child(2) {
            border-left: 3px solid #4299e1;
          }

          &:nth-child(3) {
            border-left: 3px solid #48bb78;
          }

          &:nth-child(4) {
            border-left: 3px solid #ed8936;
          }
        }
      }

      .services-list {
        display: flex;
        flex-direction: column;
        gap: 1rem;
        position: relative;
        z-index: 2;
        padding-bottom: 2rem;

        .service-card {
          background: #ffffff;
          border-radius: 12px;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
          border: 1px solid #e2e8f0;
          overflow: hidden;
          transition: all 0.3s ease;

          &:hover {
            transform: translateY(-3px);
            box-shadow: 0 8px 20px rgba(0, 0, 0, 0.1);
          }

          .service-header {
            padding: 1rem;
            cursor: pointer;
            transition: all 0.3s ease;
            display: flex;
            justify-content: space-between;
            align-items: center;
            background: #f8fafc;

            &:hover {
              background: #f1f5f9;
            }

            .service-info {
              flex: 1;
              display: flex;
              justify-content: space-between;
              align-items: center;

              .service-title {
                h4 {
                  font-size: 1.1rem;
                  font-weight: 700;
                  color: #1a202c;
                  margin: 0 0 0.25rem 0;
                  text-transform: uppercase;
                  letter-spacing: 0.5px;
                  line-height: 1.3;
                }

                .service-code {
                  font-size: 0.8rem;
                  color: #718096;
                  font-weight: 600;
                  background: linear-gradient(45deg, #667eea, #764ba2);
                  -webkit-background-clip: text;
                  -webkit-text-fill-color: transparent;
                  background-clip: text;
                  letter-spacing: 0.25px;
                }
              }

              .service-status {
                .status-badge {
                  padding: 0.375rem 0.75rem;
                  border-radius: 15px;
                  font-size: 0.7rem;
                  font-weight: 700;
                  text-transform: uppercase;
                  letter-spacing: 0.5px;
                  box-shadow: 0 2px 4px rgba(0,0,0,0.1);

                  &.status-completed {
                    background: linear-gradient(45deg, #48bb78, #38a169);
                    color: white;
                  }

                  &.status-in-progress {
                    background: linear-gradient(45deg, #4299e1, #3182ce);
                    color: white;
                  }

                  &.status-started {
                    background: linear-gradient(45deg, #ed8936, #dd6b20);
                    color: white;
                  }

                  &.status-not-started {
                    background: linear-gradient(45deg, #a0aec0, #718096);
                    color: white;
                  }
                }
              }
            }

            .service-progress {
              flex: 0 0 auto;
              margin-right: 1rem;

              .progress-info {
                display: flex;
                flex-direction: column;
                align-items: flex-end;
                margin-bottom: 0.5rem;

                .progress-text {
                  font-size: 0.875rem;
                  font-weight: 700;
                  background: linear-gradient(45deg, #667eea, #764ba2);
                  -webkit-background-clip: text;
                  -webkit-text-fill-color: transparent;
                  background-clip: text;
                  letter-spacing: -0.25px;
                }

                .jobs-count {
                  font-size: 0.7rem;
                  color: #718096;
                  font-weight: 600;
                  letter-spacing: 0.25px;
                }
              }

              .progress-bar {
                width: 100px;
                height: 8px;
                background: linear-gradient(90deg, #e2e8f0, #cbd5e0);
                border-radius: 4px;
                overflow: hidden;
                box-shadow: inset 0 1px 2px rgba(0,0,0,0.1);

                .progress-fill {
                  height: 100%;
                  background: linear-gradient(90deg, #667eea, #764ba2, #f093fb);
                  border-radius: 4px;
                  transition: width 0.6s cubic-bezier(0.4, 0, 0.2, 1);
                }
              }
            }

            .service-actions {
              flex: 0 0 auto;
            }
          }

          .service-jobs {
            border-top: 1px solid #e2e8f0;
            background: #f8fafc;
            max-height: 300px;
            overflow-y: auto;
            overflow-x: hidden;
            display: flex;
            flex-direction: column;

            .jobs-header {
              padding: 0.75rem 1rem 0.5rem;
              flex-shrink: 0;
              
              h5 {
                font-size: 0.9rem;
                font-weight: 700;
                color: #1a202c;
                margin: 0 0 0.25rem 0;
                text-transform: uppercase;
                letter-spacing: 0.5px;
                line-height: 1.3;
              }

              .jobs-subtitle {
                font-size: 0.75rem;
                color: #718096;
                font-weight: 500;
                letter-spacing: 0.25px;
                line-height: 1.4;
              }
            }

            .jobs-list {
              padding: 0 1rem 1rem;
              flex: 1;
              overflow-y: auto;
              overflow-x: hidden;

              .job-item {
                background: white;
                border-radius: 10px;
                padding: 1rem;
                margin-bottom: 0.75rem;
                border: 2px solid rgba(226, 232, 240, 0.8);
                transition: all 0.3s ease;
                box-shadow: 0 2px 8px rgba(0,0,0,0.05);
                position: relative;

                &::before {
                  content: '';
                  position: absolute;
                  top: 0;
                  left: 0;
                  width: 4px;
                  height: 100%;
                  background: linear-gradient(180deg, #667eea, #764ba2);
                  transition: all 0.3s ease;
                }

                &:last-child {
                  margin-bottom: 0;
                }

                &:hover {
                  transform: translateY(-2px);
                  box-shadow: 0 8px 20px rgba(0,0,0,0.1);
                  border-color: #667eea;
                  background: linear-gradient(135deg, #ffffff 0%, #f8fafc 100%);

                  &::before {
                    width: 6px;
                    background: linear-gradient(180deg, #667eea, #764ba2, #f093fb);
                  }
                }

                .job-content {
                  display: flex;
                  justify-content: space-between;
                  align-items: center;

                  .job-info {
                    flex: 1;
                    margin-left: 0.5rem;

                    .job-title {
                      display: flex;
                      align-items: center;
                      gap: 0.75rem;
                      margin-bottom: 0.5rem;

                      .job-name {
                        font-weight: 700;
                        color: #1a202c;
                        font-size: 1rem;
                        text-transform: uppercase;
                        letter-spacing: 0.5px;
                        line-height: 1.3;
                        text-shadow: 0 1px 2px rgba(0,0,0,0.1);
                      }

                      .job-code {
                        font-size: 0.7rem;
                        color: #718096;
                        background: linear-gradient(45deg, #667eea, #764ba2);
                        -webkit-background-clip: text;
                        -webkit-text-fill-color: transparent;
                        background-clip: text;
                        padding: 0.25rem 0.75rem;
                        border-radius: 12px;
                        font-weight: 700;
                        border: 1px solid rgba(102, 126, 234, 0.3);
                        letter-spacing: 0.25px;
                        box-shadow: 0 1px 3px rgba(0,0,0,0.1);
                      }
                    }

                    .job-description {
                      font-size: 0.8rem;
                      color: #4a5568;
                      line-height: 1.5;
                      font-weight: 500;
                      letter-spacing: 0.25px;
                      margin-left: 0.25rem;
                    }
                  }

                  .job-actions {
                    display: flex;
                    align-items: center;
                    gap: 1rem;

                    .job-status {
                      .status-indicator {
                        display: flex;
                        align-items: center;
                        gap: 0.5rem;
                        font-size: 0.8rem;
                        font-weight: 700;
                        padding: 0.5rem 1rem;
                        border-radius: 20px;
                        box-shadow: 0 2px 8px rgba(0,0,0,0.1);
                        letter-spacing: 0.25px;
                        text-transform: uppercase;

                        &.completed {
                          background: linear-gradient(45deg, #48bb78, #38a169);
                          color: white;
                          box-shadow: 0 4px 12px rgba(72, 187, 120, 0.3);
                        }

                        &.pending {
                          background: linear-gradient(45deg, #ed8936, #dd6b20);
                          color: white;
                          box-shadow: 0 4px 12px rgba(237, 137, 54, 0.3);
                        }

                        i {
                          font-size: 0.8rem;
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    }

    // Animations
    @keyframes glow {
      from {
        text-shadow: 0 0 3px rgba(255,255,255,0.5), 0 0 6px rgba(255,255,255,0.3);
      }
      to {
        text-shadow: 0 0 6px rgba(255,255,255,0.8), 0 0 12px rgba(255,255,255,0.5);
      }
    }

    @keyframes shimmer {
      0% {
        left: -100%;
      }
      100% {
        left: 100%;
      }
    }

    @keyframes float {
      0%, 100% {
        transform: translateY(0px);
      }
      50% {
        transform: translateY(-10px);
      }
    }

    // Responsive design
    @media (max-width: 768px) {
      .service-jobs-container {
        padding: 0.75rem;

        .summary-cards {
          grid-template-columns: repeat(2, 1fr);
          gap: 0.75rem;
        }

        .service-card {
          .service-header {
            padding: 0.75rem;
            flex-direction: column;
            align-items: flex-start;
            gap: 0.75rem;

            .service-info {
              width: 100%;
              flex-direction: column;
              align-items: flex-start;
              gap: 0.5rem;
            }

            .service-progress {
              width: 100%;
              margin-right: 0;

              .progress-info {
                align-items: flex-start;
              }

              .progress-bar {
                width: 100%;
              }
            }
          }

          .service-jobs {
            .jobs-list {
              .job-item {
                .job-content {
                  flex-direction: column;
                  align-items: flex-start;
                  gap: 0.75rem;

                  .job-actions {
                    width: 100%;
                    justify-content: space-between;
                  }
                }
              }
            }
          }
        }
      }
    }

    @media (max-width: 480px) {
      .service-jobs-container {
        .summary-cards {
          grid-template-columns: 1fr;
        }
      }
    }
  `]
})
export class ServiceJobsDialogComponent implements OnInit {
  @Input() visible = false;
  @Output() visibleChange = new EventEmitter<boolean>();

  services: Service[] = [];

  // Mock data
  private mockServices: Service[] = [
    {
      serviceCode: 'TRANS',
      serviceName: { codeValue: 'Transportation Service' },
      serviceJobMap: [
        {
          job: {
            jobCode: 'PACK',
            jobName: { codeValue: 'Packing' },
            description: 'Pack goods securely for transportation',
            instructions: 'Ensure proper packaging and labeling',
            isCompleted: false
          }
        },
        {
          job: {
            jobCode: 'LOAD',
            jobName: { codeValue: 'Loading' },
            description: 'Load goods onto transport vehicle',
            instructions: 'Follow loading guidelines and secure cargo',
            isCompleted: false
          }
        },
        {
          job: {
            jobCode: 'UNLOAD',
            jobName: { codeValue: 'Unloading' },
            description: 'Unload goods at destination',
            instructions: 'Carefully unload and verify goods',
            isCompleted: false
          }
        },
        {
          job: {
            jobCode: 'UNPACK',
            jobName: { codeValue: 'Unpacking' },
            description: 'Unpack and verify delivered goods',
            instructions: 'Check for damages and complete delivery',
            isCompleted: false
          }
        }
      ]
    },
    {
      serviceCode: 'WAREHOUSE',
      serviceName: { codeValue: 'Warehouse Management' },
      serviceJobMap: [
        {
          job: {
            jobCode: 'RECEIVE',
            jobName: { codeValue: 'Receiving' },
            description: 'Receive incoming goods',
            instructions: 'Verify received items against documentation',
            isCompleted: false
          }
        },
        {
          job: {
            jobCode: 'STORE',
            jobName: { codeValue: 'Storage' },
            description: 'Store goods in appropriate location',
            instructions: 'Follow storage guidelines and maintain organization',
            isCompleted: false
          }
        },
        {
          job: {
            jobCode: 'PICK',
            jobName: { codeValue: 'Picking' },
            description: 'Pick items for orders',
            instructions: 'Accurately pick items according to order specifications',
            isCompleted: false
          }
        }
      ]
    },
    {
      serviceCode: 'CUSTOMS',
      serviceName: { codeValue: 'Customs Clearance' },
      serviceJobMap: [
        {
          job: {
            jobCode: 'DOCS',
            jobName: { codeValue: 'Documentation' },
            description: 'Prepare customs documentation',
            instructions: 'Ensure all required documents are complete and accurate',
            isCompleted: false
          }
        },
        {
          job: {
            jobCode: 'CLEAR',
            jobName: { codeValue: 'Clearance' },
            description: 'Process customs clearance',
            instructions: 'Follow customs procedures and regulations',
            isCompleted: false
          }
        }
      ]
    }
  ];

  ngOnInit(): void {
    this.loadServices();
  }

  loadServices(): void {
    this.services = this.mockServices.map(service => ({
      ...service,
      isExpanded: false,
      progress: this.calculateServiceProgress(service.serviceJobMap)
    }));
  }

  private calculateServiceProgress(serviceJobMap: ServiceJobMap[]): number {
    if (serviceJobMap.length === 0) return 0;
    const completedJobs = serviceJobMap.filter(item => item.job.isCompleted).length;
    return Math.round((completedJobs / serviceJobMap.length) * 100);
  }

  getTotalJobs(): number {
    return this.services.reduce((total, service) => total + service.serviceJobMap.length, 0);
  }

  getCompletedJobs(): number {
    return this.services.reduce((total, service) => {
      return total + service.serviceJobMap.filter(item => item.job.isCompleted).length;
    }, 0);
  }

  getOverallProgress(): number {
    const totalJobs = this.getTotalJobs();
    if (totalJobs === 0) return 0;
    const completedJobs = this.getCompletedJobs();
    return Math.round((completedJobs / totalJobs) * 100);
  }

  toggleServiceExpansion(service: Service): void {
    service.isExpanded = !service.isExpanded;
  }

  getServiceStatusColor(service: Service): string {
    if (service.progress === 100) return 'status-completed';
    if (service.progress && service.progress > 50) return 'status-in-progress';
    if (service.progress && service.progress > 0) return 'status-started';
    return 'status-not-started';
  }

  getServiceStatusText(service: Service): string {
    if (service.progress === 100) return 'Completed';
    if (service.progress && service.progress > 50) return 'In Progress';
    if (service.progress && service.progress > 0) return 'Started';
    return 'Not Started';
  }

  // TrackBy functions for performance
  trackByServiceCode(index: number, service: Service): string {
    return service.serviceCode;
  }

  trackByJobCode(index: number, jobMap: ServiceJobMap): string {
    return jobMap.job.jobCode;
  }

  closeDialog(): void {
    this.visible = false;
    this.visibleChange.emit(false);
  }

  onDialogHide(): void {
    this.visibleChange.emit(false);
  }
}

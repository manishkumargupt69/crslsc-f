import { Injectable } from '@angular/core';

export interface GhuLabelPrintData {
  customerName: string;
  cnNo: string;
  originBranch: string;
  deliveryBranch: string;
  articleNames: string;
  weight: string;
  weightUom?: string;
  ghuName?: string;
}

@Injectable({
  providedIn: 'root'
})
export class GhuLabelPrintService {

  /**
   * Generates GHU Label HTML.
   * @param serials Array of GHU serial numbers to print.
   * @param data Dynamic data for printing.
   * @returns HTML string for the label.
   */
  generateHtmlForMultiple(items: { serial: string, data?: GhuLabelPrintData }[]): string {
    if (!items || items.length === 0) {
      return '';
    }
    
    let htmlContent = `
        <!DOCTYPE html>
        <html>
        <head>
            <title>Print GHU Serials</title>
            <style>
                @media print {
                    @page { size: landscape; }
                    body { margin: 0; padding: 0; -webkit-print-color-adjust: exact; }
                    .page-break { page-break-after: always; }
                }
                body { font-family: Arial, sans-serif; margin: 0; padding: 20px; background: #f5f5f5; }
                .label-container { width: 6in; height: 4in; border: 1px solid #ddd; padding: 10px 15px; box-sizing: border-box; margin: 0 auto 20px auto; background: #fff; position: relative; display: flex; flex-direction: column; }
                .label-top { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
                .logo-container { width: 100px; }
                .logo-img { width: 100%; object-fit: contain; }
                .phone-container { flex: 1; text-align: center; }
                .phone-number { font-size: 28px; font-weight: 900; color: #b91c1c; letter-spacing: 1px; white-space: nowrap; }
                .qr-container { width: 100px; display: flex; flex-direction: column; align-items: center; }
                .qr-code { width: 80px; height: 80px; border: 2px solid #000; padding: 2px; }
                .ghu-number { font-weight: bold; font-size: 16px; margin-top: 5px; letter-spacing: 1px; }
                .label-details { flex: 1; display: flex; flex-direction: column; justify-content: space-between; }
                .detail-row { display: flex; font-size: 18px; align-items: flex-end; }
                .detail-label { width: 120px; color: #333; }
                .detail-value { flex: 1; border-bottom: 2px dotted #999; margin-left: 10px; height: 24px; }
            </style>
        </head>
        <body>
    `;

    let companyName = 'COMPANY NAME';
    let logoSrc = '/images/APML_Logo.jpg';
    try {
       const userStr = sessionStorage.getItem('userData') || localStorage.getItem('userData');
       if (userStr) {
           const userData = JSON.parse(userStr);
           companyName = userData?.userData?.defaultCompanyName || userData?.userData?.clientName || 'COMPANY NAME';
       }
       const storedCompany = localStorage.getItem('selectedCompany');
       if (storedCompany) {
           companyName = storedCompany;
       }
       if (userStr) {
           const userData = JSON.parse(userStr);
           if (userData?.userData?.profile) {
               logoSrc = userData.userData.profile;
           }
       }
       const cachedLogoUrl = sessionStorage.getItem('cachedClientLogoUrl');
       if (cachedLogoUrl && logoSrc === '/images/APML_Logo.jpg') {
           logoSrc = cachedLogoUrl;
       }
    } catch(e) {}

    items.forEach((item, index) => {
        const d = item.data || { customerName: '', cnNo: '', originBranch: '', deliveryBranch: '', articleNames: '', weight: '', weightUom: '', ghuName: '' };
        const weightDisplay = d.weight ? `${d.weight} ${d.weightUom || 'KG'}` : '';
        htmlContent += `
            <div class="label-container ${index < items.length - 1 ? 'page-break' : ''}">
                <div class="label-top" style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px;">
                    <div class="logo-container" style="width: 100px; flex-shrink: 0;">
                        <img class="logo-img" style="width: 100%; object-fit: contain;" src="${logoSrc}" alt="Logo" />
                    </div>
                    <div class="phone-container" style="flex: 1; padding: 0 10px; text-align: center; overflow: hidden;">
                        <div class="phone-number" style="font-size: 16px; word-break: break-word; white-space: normal; line-height: 1.2; font-weight: 900; color: #b91c1c;">${companyName}</div>
                    </div>
                    <div class="qr-container" style="width: 100px; flex-shrink: 0; display: flex; flex-direction: column; align-items: center;">
                        <img class="qr-code" src="https://api.qrserver.com/v1/create-qr-code/?size=100x100&data=${item.serial}" />
                        <div class="ghu-number">${item.serial}</div>
                    </div>
                </div>
                <div class="label-details">
                    <div class="detail-row"><span class="detail-label">Name</span><span class="detail-value">${d.customerName || ''}</span></div>
                    <div class="detail-row"><span class="detail-label">CN No.</span><span class="detail-value">${d.cnNo || ''}</span></div>
                    <div class="detail-row"><span class="detail-label">From</span><span class="detail-value">${d.originBranch || ''}</span></div>
                    <div class="detail-row"><span class="detail-label">To</span><span class="detail-value">${d.deliveryBranch || ''}</span></div>
                    <div class="detail-row"><span class="detail-label">GHU Name</span><span class="detail-value">${d.ghuName || ''}</span></div>
                    <div class="detail-row"><span class="detail-label">Weight</span><span class="detail-value">${weightDisplay}</span></div>
                </div>
            </div>
        `;
    });

    htmlContent += `
        </body>
        </html>
    `;

    return htmlContent;
  }

  generateHtml(serials: string[], data?: GhuLabelPrintData): string {
    if (!serials || serials.length === 0) {
      return '';
    }
    
    let htmlContent = `
        <!DOCTYPE html>
        <html>
        <head>
            <title>Print GHU Serials</title>
            <style>
                @media print {
                    @page { size: landscape; }
                    body {
                        margin: 0;
                        padding: 0;
                        -webkit-print-color-adjust: exact;
                    }
                    .page-break { page-break-after: always; }
                }
                body {
                    font-family: Arial, sans-serif;
                    margin: 0;
                    padding: 20px;
                    background: #f5f5f5;
                }
                .label-container {
                    width: 6in;
                    height: 4in;
                    border: 1px solid #ddd;
                    padding: 10px 15px;
                    box-sizing: border-box;
                    margin: 0 auto 20px auto;
                    background: #fff;
                    position: relative;
                    display: flex;
                    flex-direction: column;
                }
                .label-top {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    margin-bottom: 10px;
                }
                .logo-container {
                    width: 100px;
                }
                .logo-img {
                    width: 100%;
                    object-fit: contain;
                }
                .phone-container {
                    flex: 1;
                    text-align: center;
                }
                .phone-number {
                    font-size: 28px;
                    font-weight: 900;
                    color: #b91c1c;
                    letter-spacing: 1px;
                    white-space: nowrap;
                }
                .qr-container {
                    width: 100px;
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                }
                .qr-code {
                    width: 80px;
                    height: 80px;
                    border: 2px solid #000;
                    padding: 2px;
                }
                .ghu-number {
                    font-weight: bold;
                    font-size: 16px;
                    margin-top: 5px;
                    letter-spacing: 1px;
                }
                .label-details {
                    flex: 1;
                    display: flex;
                    flex-direction: column;
                    justify-content: space-between;
                }
                .detail-row {
                    display: flex;
                    font-size: 18px;
                    align-items: flex-end;
                }
                .detail-label {
                    width: 120px;
                    color: #333;
                }
                .detail-value {
                    flex: 1;
                    border-bottom: 2px dotted #999;
                    margin-left: 10px;
                    height: 24px;
                }
            </style>
        </head>
        <body>
    `;

    let companyName = 'COMPANY NAME';
    let logoSrc = '/images/APML_Logo.jpg';
    try {
       const userStr = sessionStorage.getItem('userData') || localStorage.getItem('userData');
       if (userStr) {
           const userData = JSON.parse(userStr);
           companyName = userData?.userData?.defaultCompanyName || userData?.userData?.clientName || 'COMPANY NAME';
       }
       const storedCompany = localStorage.getItem('selectedCompany');
       if (storedCompany) {
           companyName = storedCompany;
       }
       if (userStr) {
           const userData = JSON.parse(userStr);
           if (userData?.userData?.profile) {
               logoSrc = userData.userData.profile;
           }
       }
       const cachedLogoUrl = sessionStorage.getItem('cachedClientLogoUrl');
       if (cachedLogoUrl && logoSrc === '/images/APML_Logo.jpg') {
           logoSrc = cachedLogoUrl;
       }
    } catch(e) {}

    const d = data || { customerName: '', cnNo: '', originBranch: '', deliveryBranch: '', articleNames: '', weight: '', weightUom: '' };
    const weightDisplay = d.weight ? `${d.weight} ${d.weightUom || 'KG'}` : '';

    serials.forEach((serial, index) => {
        htmlContent += `
            <div class="label-container ${index < serials.length - 1 ? 'page-break' : ''}">
                <div class="label-top" style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px;">
                    <div class="logo-container" style="width: 100px; flex-shrink: 0;">
                        <img class="logo-img" style="width: 100%; object-fit: contain;" src="${logoSrc}" alt="Logo" />
                    </div>
                    <div class="phone-container" style="flex: 1; padding: 0 10px; text-align: center; overflow: hidden;">
                        <div class="phone-number" style="font-size: 16px; word-break: break-word; white-space: normal; line-height: 1.2; font-weight: 900; color: #b91c1c;">${companyName}</div>
                    </div>
                    <div class="qr-container" style="width: 100px; flex-shrink: 0; display: flex; flex-direction: column; align-items: center;">
                        <img class="qr-code" src="https://api.qrserver.com/v1/create-qr-code/?size=100x100&data=${serial}" />
                        <div class="ghu-number">${serial}</div>
                    </div>
                </div>
                <div class="label-details">
                    <div class="detail-row"><span class="detail-label">Name</span><span class="detail-value">${d.customerName || ''}</span></div>
                    <div class="detail-row"><span class="detail-label">CN No.</span><span class="detail-value">${d.cnNo || ''}</span></div>
                    <div class="detail-row"><span class="detail-label">From</span><span class="detail-value">${d.originBranch || ''}</span></div>
                    <div class="detail-row"><span class="detail-label">To</span><span class="detail-value">${d.deliveryBranch || ''}</span></div>
                    <div class="detail-row"><span class="detail-label">GHU Name</span><span class="detail-value">${d.ghuName || ''}</span></div>
                    <div class="detail-row"><span class="detail-label">Weight</span><span class="detail-value">${weightDisplay}</span></div>
                </div>
            </div>
        `;
    });

    htmlContent += `
        </body>
        </html>
    `;

    return htmlContent;
  }
}

import { Routes } from "@angular/router";
import { FormAccessGuard } from "@/shared/guards/form-access.guard";

export const PROCUREMENT_ROUTES: Routes = [
  {
    path: "",
    loadComponent: () => import("./procurement.component").then((m) => m.ProcurementComponent),
    children: [
      {
        path: "purchaserequisition",
        data: { breadcrumb: "PR" },
        loadComponent: () => import("./purchaserequisition/purchaserequisition.component").then((m) => m.PurchaserequisitionComponent)
      },
      {
        path: "purchaserequisition/purchaserequisition-form",
        data: { breadcrumb: "PR Form" },
        loadComponent: () => import("./purchaserequisition/p-rform/p-rform.component").then((m) => m.PRFormComponent),
        // canActivate: [FormAccessGuard]
      },
      {
        path: "vendorTeam",
        data: { breadcrumb: "Vendor Team" },
        loadComponent: () => import("./vendor-team/vendor-team.component").then((m) => m.VendorTeamComponent)
      },
      {
        path: "rfq",
        data: { breadcrumb: "RFQ" },
        loadComponent: () => import("./rfq/rfq.component").then((m) => m.RfqComponent)
      },
      {
        path: "rfq/rfq-form",
        data: { breadcrumb: "RFQ Form" },
        loadComponent: () => import("./rfq/rfq-form/rfq-form.component").then((m) => m.RfqFormComponent),
        // canActivate: [FormAccessGuard]
      },
      {
        path: "po",
        data: { breadcrumb: "PO" },
        loadComponent: () => import("./po/po.component").then((m) => m.PoComponent)
      },
      {
        path: "po/po-form",
        data: { breadcrumb: "PO Form" },
        loadComponent: () => import("./po/po-form/po-form.component").then((m) => m.PoFormComponent),
      },
      {
        path: "gsrn",
        data: { breadcrumb: "GSRN" },
        loadComponent: () => import("./gsrn/gsrn.component").then((m) => m.GsrnComponent)
      },
      {
        path: "gsrn/gsrn-form",
        data: { breadcrumb: "GSRN Form" },
        loadComponent: () => import("./gsrn/gsrn-form/gsrn-form.component").then((m) => m.GsrnFormComponent)
        // canActivate: [FormAccessGuard]
      },
      {
        path: "bidPending",
        data: { breadcrumb: "Vendor Portal" },
        loadComponent: () => import("./vendor-portal/vendor-portal.component").then((m) => m.VendorPortalComponent)
      },
      {
        path: "bidCompleted",
        data: { breadcrumb: "Bid Completed" },
        loadComponent: () => import("./bid-completed/bid-completed.component").then((m) => m.BidCompletedComponent)
      },
      {
        path: "approval",
        data: { breadcrumb: "Approval" },
        loadComponent: () => import("./approval/approval.component").then((m) => m.ApprovalComponent)
      },
      {
        path: "prTable",
        data: { breadcrumb: "PR Form" },
        loadComponent: () => import("./pr-table/pr-table.component").then((m) => m.PrTableComponent)
      },
      {
        path: "bid-rfq-response",
        data: { breadcrumb: "Bid RFQ Response" },
        loadComponent: () => import("./bidrfq-response/bidrfq-response.component").then((m) => m.BidrfqResponseComponent)
      },
      {
        path: "vendor-team-form",
        data: { breadcrumb: "Teams Form" },
        loadComponent: () => import("./vendor-team-form/vendor-team-form.component").then((m) => m.VendorTeamFormComponent)
      },
      {
        path: "vendor-equipment-form",
        data: { breadcrumb: "Equipments Form" },
        loadComponent: () => import("./vendor-equipment/vendor-equipment-form/vendor-equipment-form.component").then((m) => m.VendorEquipmentFormComponent)
      },
      {
        path: "vendorEquipment",
        data: { breadcrumb: "Equipments" },
        loadComponent: () => import("./vendor-equipment/vendor-equipment.component").then((m) => m.VendorEquipmentComponent)
      },
      {
        path: "material-request",
        data: { breadcrumb: "Material Request" },
        loadComponent: () => import("./material-request/material-request.component").then((m) => m.MaterialRequestComponent)
      },
      {
        path: "material-request/material-request-form",
        data: { breadcrumb: "Material Request Form" },
        loadComponent: () => import("./material-request/material-request-form/material-request-form.component").then((m) => m.MaterialRequestFormComponent)
      },
      {
        path: "return-items",
        data: { breadcrumb: "Supplier Return Items" },
        loadComponent: () => import("./supplier-return-items/supplier-return-items.component").then((m) => m.SupplierReturnItemsComponent)
      },
      {
        path: "return-items/form",
        data: { breadcrumb: "Return Items Form" },
        loadComponent: () => import("./supplier-return-items/return-items-form/return-items-form.component").then((m) => m.ReturnItemsFormComponent)
      },
      {
        path: "return-items/form/:id",
        data: { breadcrumb: "Return Items Form" },
        loadComponent: () => import("./supplier-return-items/return-items-form/return-items-form.component").then((m) => m.ReturnItemsFormComponent)
      }
    ]
  }
];


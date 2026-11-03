export const GC_DETAILS_PAYLOAD = {
  include: {
    Charge: {
      include: {
        includingCharge: {
          include: {
            chargeType: {
              select: {
                nameCode: true,
                id: true
              }
            }
          }
        }
      }
    },
    instructions: true,
    shipmentDetails: {
      select: {
        id: true,
        ghuid: true,
        ghuName: true,
        ghuCode: true,
        ghuDescription: true,
        quantity: true,
        weight: true,
        totalWeight: true,
        totalVolume: true,
        totalDistance: true,
        totalPackages: true,
        weightUom: true,
        volumeUom: true,
        goodsValue: true,
        hsnCode: true,
        materialGroup: true,
        dimensions: true,
        isHazardous: true,
        material: {
          select: {
            id: true,
            materialName: true,
            nameCode: true
          }
        },
        materialId: true,
        bookingRequestId: true,
        gcId: true,
        articleMasterId: true,
        serials: true,
        labelSerials: true
      }
    },
    vehicleType: {
      select: {
        vehicleType: true,
        id: true
      }
    },
    invoice: true,
    bookingBranch: {
      select: {
        nameCode: true,
        id: true,
        city: {
          select: {
            name: true
          }
        }
      }
    },
    servingBranch: {
      select: {
        nameCode: true,
        id: true
      }
    },
    deliveryBranch: {
      select: {
        name: true,
        nameCode: true,
        id: true,
        branchCode: true
      }
    },
    customer: {
      select: {
        nameCode: true,
        id: true,
        name: true,
        code: true,
        prePrinted: true,
        country: {
          select: {
            id: true,
            name: true,
            code: true
          }
        }
      }
    },
    riskCover: {
      select: {
        clientWiseGeneralCode: true,
        codeValue: true,
        id: true
      }
    },
    customerContract: {
      include: {
        rateCharts: true,
        ntRateCharts: true
      }
    },
    transportServiceType: {
      select: {
        id: true,
        serviceCode: true,
        description: true,
        nameCode: true,
        serviceName: {
          select: {
            id: true,
            nameCode: true
          }
        }
      }
    },
    billingParty: {
      select: {
        id: true,
        name: true,
        nameCode: true,
        customerCode: true
      }
    },
    consignor: {
      include: {
        city: {
          select: {
            name: true,
            clientWiseCity: {
              select: {
                pickupBranch: {
                  select: {
                    nameCode: true,
                    id: true
                  }
                },
                deliveryBranch: {
                  select: {
                    nameCode: true,
                    id: true,
                    branchCode: true
                  }
                }
              }
            }
          }
        }
      }
    },
    consignee: {
      include: {
        city: {
          select: {
            name: true,
            clientWiseCity: {
              select: {
                pickupBranch: {
                  select: {
                    nameCode: true,
                    id: true
                  }
                },
                deliveryBranch: {
                  select: {
                    nameCode: true,
                    id: true,
                    branchCode: true
                  }
                }
              }
            }
          }
        }
      }
    },
    attachments: true,
    articles: {
      include: {
        articleCategory: {
          select: {
            codeValue: true
          }
        },
        articleLocation: {
          select: {
            codeValue: true
          }
        }
      }
    },
    BookingService: {
      select: {
        serviceId: true,
        subServiceId: true,
        bookingServiceJob: true,
        isReadOnly: true,
        startDate: true,
        endDate: true
      }
    },
    transportSubService: {
      select: {
        subService: {
          select: {
            name: true,
            id: true
          }
        }
      }
    },
    bookingJobs: {
      include: {
        bookingTask: {
          include: {
            taskActions: true,
            taskInstructions: true
          }
        }
      }
    },
    gcStatus: {
      select: {
        codeValue: true
      }
    },
    gcType: {
      select: {
        codeValue: true,
        id: true
      }
    },
    booking: true
  }
};

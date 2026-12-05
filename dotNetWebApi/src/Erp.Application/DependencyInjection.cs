using Erp.Application.Modules.Accounting;
using Erp.Application.Modules.Hr;
using Erp.Application.Modules.Identity;
using Erp.Application.Modules.Inventory;
using Erp.Application.Modules.Procurement;
using Erp.Application.Modules.Sales;
using FluentValidation;
using Microsoft.Extensions.DependencyInjection;

namespace Erp.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        services.AddValidatorsFromAssembly(typeof(DependencyInjection).Assembly);

        services.AddScoped<IAuthService, AuthService>();
        services.AddScoped<IAccountingService, AccountingService>();
        services.AddScoped<IInventoryService, InventoryService>();
        services.AddScoped<IProcurementService, ProcurementService>();
        services.AddScoped<ISalesService, SalesService>();
        services.AddScoped<IHrService, HrService>();

        return services;
    }
}


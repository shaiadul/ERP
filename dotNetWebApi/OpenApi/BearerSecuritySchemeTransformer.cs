using Microsoft.AspNetCore.OpenApi;
using Microsoft.OpenApi;

namespace dotNetWebApi.OpenApi;

public sealed class BearerSecuritySchemeTransformer : IOpenApiDocumentTransformer
{
    public Task TransformAsync(OpenApiDocument document, OpenApiDocumentTransformerContext context, CancellationToken cancellationToken)
    {
        document.Info ??= new OpenApiInfo();
        document.Info.Title = "Enterprise ERP API";
        document.Info.Version = "v1";
        document.Info.Description = "Production-ready .NET 10 ERP Web API covering Inventory, Procurement, Sales, Accounting & GL, HR & Payroll, and RBAC Identity.";

        document.Components ??= new OpenApiComponents();
        document.Components.SecuritySchemes ??= new Dictionary<string, IOpenApiSecurityScheme>();
        document.Components.SecuritySchemes["Bearer"] = new OpenApiSecurityScheme
        {
            Type = SecuritySchemeType.Http,
            Scheme = "bearer",
            BearerFormat = "JWT",
            Description = "Enter JWT Bearer token"
        };

        return Task.CompletedTask;
    }
}


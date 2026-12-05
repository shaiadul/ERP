using Erp.Domain.Common;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace dotNetWebApi.Middleware;

public sealed class GlobalExceptionHandler(
    ILogger<GlobalExceptionHandler> logger,
    IHostEnvironment environment) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(
        HttpContext httpContext,
        Exception exception,
        CancellationToken cancellationToken)
    {
        var (statusCode, title, detail) = exception switch
        {
            NotFoundException nf => (StatusCodes.Status404NotFound, "Resource Not Found", nf.Message),
            ConflictException cf => (StatusCodes.Status409Conflict, "Resource Conflict", cf.Message),
            ForbiddenException fb => (StatusCodes.Status403Forbidden, "Forbidden", fb.Message),
            DomainException dm => (StatusCodes.Status400BadRequest, "Business Rule Violation", dm.Message),
            DbUpdateConcurrencyException => (StatusCodes.Status409Conflict, "Concurrency Conflict", "The record was modified by another request. Please retry."),
            _ => (StatusCodes.Status500InternalServerError, "Internal Server Error",
                environment.IsDevelopment() ? exception.Message : "An unexpected error occurred.")
        };

        if (statusCode >= 500)
        {
            logger.LogError(exception, "Unhandled exception while processing {Method} {Path}", httpContext.Request.Method, httpContext.Request.Path);
        }
        else
        {
            logger.LogWarning("Handled domain/request exception ({StatusCode}): {Message}", statusCode, exception.Message);
        }

        var problem = new ProblemDetails
        {
            Status = statusCode,
            Title = title,
            Detail = detail,
            Instance = httpContext.Request.Path
        };
        problem.Extensions["traceId"] = httpContext.TraceIdentifier;

        httpContext.Response.StatusCode = statusCode;
        await httpContext.Response.WriteAsJsonAsync(problem, cancellationToken);
        return true;
    }
}


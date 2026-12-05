namespace Erp.Domain.Common;

public class DomainException(string message) : Exception(message);

public sealed class NotFoundException(string entityName, object key)
    : DomainException($"{entityName} with identifier '{key}' was not found.");

public sealed class ConflictException(string message)
    : DomainException(message);

public sealed class ForbiddenException(string message)
    : DomainException(message);

public sealed class BusinessRuleException(string message)
    : DomainException(message);


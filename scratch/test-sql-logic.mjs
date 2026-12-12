// Test SQL boolean logic for NULL IN / NOT IN
// In SQL:
// (NULL NOT IN ('admin')) -> is it TRUE, FALSE, or NULL?
// In SQL: x NOT IN ('admin') is equivalent to: NOT (x = 'admin').
// When x is NULL:
// (NULL = 'admin') is NULL.
// NOT (NULL) is NULL.
// In PL/pgSQL: IF condition THEN ...
// PL/pgSQL evaluates IF condition:
// A condition is satisfied if and only if it evaluates to TRUE.
// If it evaluates to FALSE or NULL, the THEN branch is NOT taken!
console.log("SQL truth evaluation:");
console.log("When get_auth_role() is NULL:");
console.log("get_auth_role() = admin -> NULL");
console.log("get_auth_role() NOT IN (admin) -> NULL");
console.log("IF NULL THEN -> FALSE (THEN block is NOT executed!)");

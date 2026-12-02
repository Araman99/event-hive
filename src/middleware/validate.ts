import { NextFunction, Request, Response } from "express";
import { z, ZodType } from "zod";
import { httpStatus } from "../utils/httpStatus";

export interface ValidationSchemas {
  body?: ZodType;
  query?: ZodType;
  params?: ZodType;
}

/**
 * Validates request body / query / params against the given Zod schemas.
 * On success the parsed (and coerced) values replace the raw ones so
 * downstream handlers work with clean, typed data.
 */
export const validate =
  (schemas: ValidationSchemas) =>
  (req: Request, res: Response, next: NextFunction): void => {
    const targets = [
      { source: "body" as const, schema: schemas.body, data: req.body },
      { source: "query" as const, schema: schemas.query, data: req.query },
      { source: "params" as const, schema: schemas.params, data: req.params },
    ];

    const errors: { field: string; message: string }[] = [];
    const parsed: Record<string, unknown> = {};

    for (const target of targets) {
      if (!target.schema) continue;

      const result = target.schema.safeParse(target.data);
      if (!result.success) {
        for (const issue of result.error.issues) {
          errors.push({
            field: issue.path.join(".") || target.source,
            message: issue.message,
          });
        }
        continue;
      }
      parsed[target.source] = result.data;
    }

    if (errors.length > 0) {
      res.status(httpStatus.BAD_REQUEST).json({
        success: false,
        message: "Validation Error",
        errors,
      });
      return;
    }

    if (parsed.body !== undefined) req.body = parsed.body;
    // Express 5 exposes `req.query` as a getter-only accessor, so it cannot be
    // reassigned — doing so throws a TypeError. Mutate the existing object in
    // place so the coerced values are still visible to downstream handlers.
    if (parsed.query !== undefined) {
      Object.assign(req.query, parsed.query);
    }
    if (parsed.params !== undefined)
      req.params = parsed.params as Request["params"];

    next();
  };

/** Reusable id path param schema — must be a positive integer. */
export const idParamSchema = z.object({
  id: z.coerce.number().int().positive("Must be a positive integer"),
});

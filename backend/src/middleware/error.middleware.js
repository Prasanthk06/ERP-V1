import { Prisma } from "@prisma/client";

export const notFound = (req, res) => {
  return res.status(404).json({
    success: false,
    message: "Route not found"
  });
};

export const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || "Internal server error";

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      statusCode = 409;
      message = "A record with this value already exists";
    }

    if (err.code === "P2025") {
      statusCode = 404;
      message = "Record not found";
    }
  }

  if (statusCode >= 500) {
    // Keep the client response generic, but preserve Prisma's validation
    // details in development logs so failing queries can be diagnosed.
    if (process.env.NODE_ENV === "development") {
      console.error("[BACKEND ERROR]", {
        name: err.name,
        code: err.code || "SERVER_ERROR",
        message: err.message,
        stack: err.stack
      });
    } else {
      console.error("[BACKEND ERROR]", err.name, err.code || "SERVER_ERROR");
    }
    message = "Internal server error";
  }

  return res.status(statusCode).json({
    success: false,
    message
  });
};

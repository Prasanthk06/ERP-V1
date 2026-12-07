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
    console.error(err.name, err.code || "SERVER_ERROR");
    message = "Internal server error";
  }

  return res.status(statusCode).json({
    success: false,
    message
  });

  console.error("[BACKEND ERROR]", {
    name: err.name,
    message: err.message,
    code: err.code,
    stack: err.stack
});
};
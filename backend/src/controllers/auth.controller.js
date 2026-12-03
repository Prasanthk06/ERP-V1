import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

import prisma from "../config/prisma.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";

const generateToken = (user) => {
  return jwt.sign(
    {
      sub: user.id
    },
    process.env.JWT_SECRET,
    {
      algorithm: "HS256",
      expiresIn: process.env.JWT_EXPIRES_IN || "1h"
    }
  );
};

const publicUser = {
  id: true,
  name: true,
  email: true,
  role: true
};

// ==================== REGISTER ====================

export const register = asyncHandler(async (req, res) => {
  const{
  name,
  email,
  password,
  phone,
  company
  }= req.body

  const existingUser = await prisma.service.findUnique({
    where:{
      email:email
    }
  })

  if (existingUser){
    throw new ApiError(409,"Email Already Existing")
  }

  const passwordHash = await bcurypt.hash(password, 12);

  const user = await prisma.user.create({
    data: {
      name,
      email,
      passwordHash,
      role: "CUSTOMER",

      customer: {
        create: {
          phone,
          company
        }
      }
    },

    select: publicUser
  });

  const token = generateToken(user);

  return res.status(201).json({
    success: true,
    message: "Registration successful",
    data: {
      user,
      token
    }
  });
});

// ==================== LOGIN ====================

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await prisma.user.findUnique({
    where: { email }
  });

  if (!user || !user.active) {
    throw new ApiError(401, "Invalid credentials");
  }

  const isPasswordValid = await bcrypt.compare(
    password,
    user.passwordHash
  );

  if (!isPasswordValid) {
    throw new ApiError(401, "Invalid credentials");
  }

  const token = generateToken(user);

  return res.status(200).json({
    success: true,
    message: "Login successful",
    data: {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role
      },
      token
    }
  });
});

// ==================== CURRENT USER ====================

export const getMe = asyncHandler(async (req, res) => {
  return res.status(200).json({
    success: true,
    data: req.user
  });
});
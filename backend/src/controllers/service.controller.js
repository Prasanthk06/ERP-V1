import prisma from "../config/prisma.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";

// ==================== PUBLIC SERVICES ====================

export const getServices = asyncHandler(
    async (req, res) => {

        const { category } = req.query;

        const allowedCategories = [
            "PRINTER",
            "SERVER",
            "WIFI"
        ];

        if (
            category !== undefined &&
            !allowedCategories.includes(category)
        ) {
            throw new ApiError(400, "Invalid service category");
        }

        const services = await prisma.service.findMany({

            where: {
                active: true,

                ...(category && {
                    category: category
                })
            },

            orderBy: {
                createdAt: "desc"
            }

        });

        res.status(200).json({
            success: true,
            data: services
        });
    }
);

// ==================== SINGLE SERVICE ====================

export const getServiceById = asyncHandler(
  async(req,res)=>{
    const service = await prisma.service.findFirst({
      where:{
        id:req.params.id,
        active:true
      }
    })

    if(!service){
      throw new ApiError(404,'Data Not found')
    }

    res.status(200).json({
      success:true,
      data:service
    })
  }
);

// ==================== ADMINN SERVICES ====================

export const getAdminServices = asyncHandler(
  async (req, res) => {
    const services = await prisma.service.findMany({
      orderBy: {
        createdAt: "desc"
      }
    });

    return res.status(200).json({
      success: true,
      data: services
    });
  }
);

// ==================== CREATE SERVICE ====================

export const createService = asyncHandler(
  async(req,res)=>{
    const service = await prisma.service.create({
      data:req.body
    })

  res.status(201).json({
    success:true,
    data:service,
    message:"Service Created Sucessfully"
  })
  }
)
// ==================== UPDATE SERVICE ====================

export const updateService = asyncHandler(
  async (req,res)=>{
    const service = await prisma.service.update({
          where: {
            id:req.params.id
          },
          data:req.body
        })
    res.status(200).json({
      success:true,
      data:service,
      message:"Data Updated Sucessfully"
    })
      }
)

// ==================== DEACTIVATE SERVICE ====================

export const deactivateService = asyncHandler(
  async(req,res)=>{
    const service = await prisma.service.update({
      where:{
        id:req.params.id
      },
      data:{
        active:false
      }
    })
    res.status(200).json({
      success:true,
      message:"Data deleted Sucessfully"
    })
  }
)
const express = require("express");
const router = express.Router();
const mongoose = require("mongoose");
const Property = require("../models/Property");
const { resolveBlobUrl } = require("../utils/vercelBlob");

function getTokenValue(req, queryKey, headerKey) {
  const queryValue = req.query?.[queryKey];
  if (queryValue) return String(queryValue);

  const headerValue = req.headers?.[headerKey];
  if (headerValue) return String(headerValue);

  return "";
}

function verifyProjectsAccess(req, res, next) {
  const expectedApiKey = process.env.PROJECT_LISTING_API_KEY;
  const expectedProjectId = process.env.PROJECT_LISTING_ID;

  if (!expectedApiKey || !expectedProjectId) {
    return res.status(503).json({
      success: false,
      message: "Projects API is not configured",
    });
  }

  const incomingApiKey = getTokenValue(req, "apiKey", "x-api-key");
  const incomingProjectId = getTokenValue(req, "projectId", "x-project-id");

  if (incomingApiKey !== expectedApiKey || incomingProjectId !== expectedProjectId) {
    return res.status(401).json({
      success: false,
      message: "Unauthorized",
    });
  }

  next();
}

async function toProjectListing(property) {
  const project = {
    id: property._id,
    title: property.title || "",
    description: property.description || "",
    details: property.details || null,
    createdAt: property.createdAt,
  };

  const imageUrl = await resolveBlobUrl(property.imagePath || null, {
    host: property.imageHost || null,
    access: property.imageAccess || "public",
  });
  if (imageUrl) {
    project.imageUrl = imageUrl;
  }

  return project;
}

router.get("/", verifyProjectsAccess, async (req, res) => {
  try {
    const approvedListings = await Property.find(
      { approvalStatus: "approved", showOnHomepage: true },
      "title description details imagePath imageHost imageAccess createdAt",
    ).sort({ createdAt: -1 });

    const projects = await Promise.all(approvedListings.map(toProjectListing));

    res.status(200).json({
      success: true,
      projects,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Error fetching projects",
    });
  }
});

router.get("/:id", verifyProjectsAccess, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({
        success: false,
        message: "Project not found",
      });
    }

    const listing = await Property.findOne(
      {
        _id: req.params.id,
        approvalStatus: "approved",
        showOnHomepage: true,
      },
      "title description details imagePath imageHost imageAccess createdAt",
    );

    if (!listing) {
      return res.status(404).json({
        success: false,
        message: "Project not found",
      });
    }

    const project = await toProjectListing(listing);
    res.status(200).json({
      success: true,
      project,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Error fetching project",
    });
  }
});

module.exports = router;

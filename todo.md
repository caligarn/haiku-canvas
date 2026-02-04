# Haiku Canvas TODO

## Database & Schema
- [x] Create haikus table with text fields, author name, timestamp
- [x] Create generated_images table with image URL, prompt, timestamp, and relation to haikus
- [x] Push database schema changes

## Backend API
- [x] Request FAL API key from user
- [x] Implement cumulative prompt building system
- [x] Create tRPC procedure for haiku submission
- [x] Integrate Flux Schnell via FAL API for image generation
- [x] Upload generated images to S3 storage
- [x] Create tRPC procedure to fetch all haikus and images for gallery
- [x] Write vitest tests for haiku submission and image generation

## Frontend UI
- [x] Design color palette and visual style
- [x] Build scrolling horizontal gallery component
- [x] Implement hover overlay for haiku text and author display
- [x] Create haiku submission form with name input
- [x] Implement 5-7-5 syllable validation for haiku text fields
- [x] Display latest generated image prominently below gallery
- [x] Add loading states during image generation
- [x] Handle error states gracefully

## Testing & Deployment
- [x] Test complete haiku submission workflow
- [x] Verify cumulative prompt building works correctly
- [x] Test gallery display and hover interactions
- [x] Create checkpoint for deployment

## Enhancement: Art Style & Cumulative Imagery
- [x] Add watercolor/painting style base to all image generation prompts
- [x] Enhance cumulative prompt building to integrate previous imagery descriptions
- [x] Ensure each new image builds upon and incorporates visual elements from all previous images
- [x] Test that images become progressively more complex over time
- [x] Update tests to verify enhanced prompt building

## New Features: Style Variations, Canvas Reset, Time-lapse
- [x] Add canvas collections table to database schema
- [x] Add style field to generated_images table
- [x] Create backend API for style selection (watercolor, oil painting, ink wash, digital art)
- [x] Implement canvas reset functionality to start new themed collections
- [x] Build time-lapse visualization showing artwork evolution
- [x] Add style picker UI component to submission form
- [x] Add reset canvas button with confirmation dialog
- [x] Create animated time-lapse viewer component
- [x] Update image generation to use selected style
- [x] Test style variations generate correctly
- [x] Test canvas reset preserves archive
- [x] Test time-lapse animation displays progression

## Change Request: Art Style Lock per Canvas
- [x] Add artStyle field to canvas_collections table
- [x] Update backend to set canvas art style on first submission
- [x] Update backend to enforce art style inheritance for subsequent submissions
- [x] Update frontend to show style picker only when canvas is empty
- [x] Update frontend to display locked art style for existing canvases
- [x] Update tests to verify art style locking behavior

## Bug Fix: API Mutation Error
- [x] Investigate "Load failed" API mutation error on page load
- [x] Identify root cause of the error
- [x] Implement fix for the error
- [x] Test that the error is resolved

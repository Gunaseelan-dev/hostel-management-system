const mongoose = require('mongoose');

const roomSchema = new mongoose.Schema(
  {
    roomNumber: {
      type: String,
      required: [true, 'Room number is required'],
      unique: true,
      trim: true,
      uppercase: true,
    },
    block: {
      type: String,
      required: [true, 'Block is required'],
      trim: true,
      default: 'Block A',
    },
    floor: {
      type: Number,
      required: [true, 'Floor is required'],
      min: [0, 'Floor cannot be negative'],
    },
    type: {
      type: String,
      enum: ['single', 'double', 'triple', 'dorm'],
      default: 'double',
    },
    capacity: {
      type: Number,
      required: [true, 'Room capacity is required'],
      min: [1, 'Capacity must be at least 1'],
      max: [20, 'Capacity cannot exceed 20'],
    },
    occupiedCount: {
      type: Number,
      default: 0,
      min: [0, 'Occupied count cannot be negative'],
    },
    monthlyFee: {
      type: Number,
      required: [true, 'Monthly fee is required'],
      min: [0, 'Monthly fee cannot be negative'],
    },
    amenities: {
      type: [String],
      default: [],
    },
    status: {
      type: String,
      enum: ['available', 'full', 'maintenance'],
      default: 'available',
    },
  },
  {
    timestamps: true,
  }
);

roomSchema.methods.syncAvailabilityStatus = function syncAvailabilityStatus() {
  if (this.status === 'maintenance') {
    return this.status;
  }
  this.status = this.occupiedCount >= this.capacity ? 'full' : 'available';
  return this.status;
};

roomSchema.pre('save', function preSave(next) {
  if (this.occupiedCount > this.capacity) {
    return next(new Error('Occupied count cannot exceed room capacity'));
  }
  this.syncAvailabilityStatus();
  return next();
});

module.exports = mongoose.model('Room', roomSchema);

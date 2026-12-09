const mongoose = require('mongoose');

const feePaymentSchema = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
      required: [true, 'Student is required'],
    },
    month: {
      type: Number,
      required: [true, 'Billing month is required'],
      min: [1, 'Month must be between 1 and 12'],
      max: [12, 'Month must be between 1 and 12'],
    },
    year: {
      type: Number,
      required: [true, 'Billing year is required'],
      min: [2020, 'Year must be >= 2020'],
      max: [2100, 'Year must be <= 2100'],
    },
    amount: {
      type: Number,
      required: [true, 'Fee amount is required'],
      min: [0, 'Fee amount cannot be negative'],
    },
    paidAmount: {
      type: Number,
      default: 0,
      min: [0, 'Paid amount cannot be negative'],
    },
    dueDate: {
      type: Date,
      required: [true, 'Due date is required'],
    },
    paidDate: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: ['paid', 'pending', 'partial'],
      default: 'pending',
    },
    paymentMethod: {
      type: String,
      enum: ['cash', 'upi', 'card', 'bank_transfer', 'other'],
      default: 'upi',
    },
    transactionId: {
      type: String,
      trim: true,
      default: '',
    },
    receiptKey: {
      type: String,
      default: '',
    },
    remarks: {
      type: String,
      trim: true,
      default: '',
    },
    recordedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

feePaymentSchema.index({ student: 1, month: 1, year: 1 }, { unique: true });

feePaymentSchema.pre('save', function syncFeeStatus(next) {
  if (this.paidAmount > this.amount) {
    return next(new Error('Paid amount cannot exceed total fee amount'));
  }

  if (this.paidAmount >= this.amount && this.amount > 0) {
    this.status = 'paid';
    if (!this.paidDate) {
      this.paidDate = new Date();
    }
  } else if (this.paidAmount > 0) {
    this.status = 'partial';
  } else {
    this.status = 'pending';
    this.paidDate = null;
  }

  return next();
});

module.exports = mongoose.model('FeePayment', feePaymentSchema);

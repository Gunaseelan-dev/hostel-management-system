const Room = require('../models/Room');
const Student = require('../models/Student');

const syncRoomStatus = async (roomId) => {
  const room = await Room.findById(roomId);
  if (!room) return null;
  room.syncAvailabilityStatus();
  await room.save();
  return room;
};

/**
 * GET /api/rooms
 * List rooms with optional filters (status, block, type, search).
 */
const getRooms = async (req, res, next) => {
  try {
    const { status, block, type, search } = req.query;
    const filter = {};

    if (status) filter.status = status;
    if (block) filter.block = new RegExp(block.trim(), 'i');
    if (type) filter.type = type;
    if (search) {
      const regex = new RegExp(search.trim(), 'i');
      filter.$or = [{ roomNumber: regex }, { block: regex }];
    }

    const rooms = await Room.find(filter).sort({ block: 1, floor: 1, roomNumber: 1 });
    return res.status(200).json({ count: rooms.length, rooms });
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/rooms/:id
 * Get room details along with currently allocated students.
 */
const getRoomById = async (req, res, next) => {
  try {
    const room = await Room.findById(req.params.id);
    if (!room) {
      return res.status(404).json({ message: 'Room not found' });
    }
    const occupants = await Student.find({ room: room._id }).select(
      'rollNumber name email phone department year status'
    );
    return res.status(200).json({ room, occupants });
  } catch (error) {
    return next(error);
  }
};

/**
 * POST /api/rooms
 * Create a new hostel room.
 */
const createRoom = async (req, res, next) => {
  try {
    const { roomNumber, block, floor, type, capacity, monthlyFee, amenities, status } = req.body;
    const room = await Room.create({
      roomNumber,
      block,
      floor,
      type,
      capacity,
      monthlyFee,
      amenities: Array.isArray(amenities) ? amenities : [],
      status: status === 'maintenance' ? 'maintenance' : 'available',
    });

    return res.status(201).json({ message: 'Room created successfully', room });
  } catch (error) {
    return next(error);
  }
};

/**
 * PUT /api/rooms/:id
 * Update room details. Prevents reducing capacity below current occupiedCount.
 */
const updateRoom = async (req, res, next) => {
  try {
    const room = await Room.findById(req.params.id);
    if (!room) {
      return res.status(404).json({ message: 'Room not found' });
    }

    const { roomNumber, block, floor, type, capacity, monthlyFee, amenities, status } = req.body;

    if (capacity !== undefined && Number(capacity) < room.occupiedCount) {
      return res.status(400).json({
        message: `Cannot set capacity (${capacity}) below current occupied count (${room.occupiedCount})`,
      });
    }

    if (roomNumber !== undefined) room.roomNumber = roomNumber;
    if (block !== undefined) room.block = block;
    if (floor !== undefined) room.floor = floor;
    if (type !== undefined) room.type = type;
    if (capacity !== undefined) room.capacity = capacity;
    if (monthlyFee !== undefined) room.monthlyFee = monthlyFee;
    if (amenities !== undefined) room.amenities = amenities;

    if (status === 'maintenance') {
      if (room.occupiedCount > 0) {
        return res.status(400).json({
          message: 'Cannot set room to maintenance while students are allocated',
        });
      }
      room.status = 'maintenance';
    } else if (status !== undefined) {
      room.status = 'available';
      room.syncAvailabilityStatus();
    }

    await room.save();
    return res.status(200).json({ message: 'Room updated successfully', room });
  } catch (error) {
    return next(error);
  }
};

/**
 * DELETE /api/rooms/:id
 * Delete room if no students are currently allocated.
 */
const deleteRoom = async (req, res, next) => {
  try {
    const room = await Room.findById(req.params.id);
    if (!room) {
      return res.status(404).json({ message: 'Room not found' });
    }

    if (room.occupiedCount > 0) {
      return res.status(400).json({
        message: 'Cannot delete room while students are allocated to it',
      });
    }

    await room.deleteOne();
    return res.status(200).json({ message: 'Room deleted successfully' });
  } catch (error) {
    return next(error);
  }
};

/**
 * POST /api/rooms/allocate
 * Allocate or transfer a student into a room while enforcing capacity atomically.
 */
const allocateRoom = async (req, res, next) => {
  try {
    const { studentId, roomId } = req.body;

    const student = await Student.findById(studentId);
    if (!student) {
      return res.status(404).json({ message: 'Student not found' });
    }

    if (student.status !== 'active') {
      return res.status(400).json({ message: 'Cannot allocate room to an inactive student' });
    }

    if (student.room && String(student.room) === String(roomId)) {
      return res.status(400).json({ message: 'Student is already allocated to this room' });
    }

    const targetRoom = await Room.findOneAndUpdate(
      {
        _id: roomId,
        status: { $ne: 'maintenance' },
        $expr: { $lt: ['$occupiedCount', '$capacity'] },
      },
      { $inc: { occupiedCount: 1 } },
      { new: true }
    );

    if (!targetRoom) {
      const existingRoom = await Room.findById(roomId);
      if (!existingRoom) {
        return res.status(404).json({ message: 'Target room not found' });
      }
      if (existingRoom.status === 'maintenance') {
        return res.status(400).json({ message: 'Room is currently under maintenance' });
      }
      return res.status(400).json({
        message: `Room ${existingRoom.roomNumber} is already at full capacity (${existingRoom.capacity})`,
      });
    }

    const previousRoomId = student.room;
    try {
      student.room = targetRoom._id;
      await student.save();
    } catch (saveError) {
      await Room.findByIdAndUpdate(targetRoom._id, { $inc: { occupiedCount: -1 } });
      await syncRoomStatus(targetRoom._id);
      throw saveError;
    }

    await syncRoomStatus(targetRoom._id);

    if (previousRoomId) {
      await Room.findOneAndUpdate(
        { _id: previousRoomId, occupiedCount: { $gt: 0 } },
        { $inc: { occupiedCount: -1 } }
      );
      await syncRoomStatus(previousRoomId);
    }

    const updatedStudent = await Student.findById(student._id).populate('room');
    const updatedRoom = await Room.findById(targetRoom._id);

    return res.status(200).json({
      message: `Room ${updatedRoom.roomNumber} allocated to ${updatedStudent.name}`,
      student: updatedStudent,
      room: updatedRoom,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * POST /api/rooms/deallocate
 * Remove a student from their currently allocated room.
 */
const deallocateRoom = async (req, res, next) => {
  try {
    const { studentId } = req.body;
    const student = await Student.findById(studentId);
    if (!student) {
      return res.status(404).json({ message: 'Student not found' });
    }

    if (!student.room) {
      return res.status(400).json({ message: 'Student does not have an allocated room' });
    }

    const previousRoomId = student.room;
    student.room = null;
    await student.save();

    await Room.findOneAndUpdate(
      { _id: previousRoomId, occupiedCount: { $gt: 0 } },
      { $inc: { occupiedCount: -1 } }
    );
    const updatedRoom = await syncRoomStatus(previousRoomId);

    return res.status(200).json({
      message: 'Room deallocated successfully',
      student,
      room: updatedRoom,
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getRooms,
  getRoomById,
  createRoom,
  updateRoom,
  deleteRoom,
  allocateRoom,
  deallocateRoom,
};

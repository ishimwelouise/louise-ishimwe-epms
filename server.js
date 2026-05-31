import express from 'express';
import cors from 'cors';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import pool from './db.js';

dotenv.config();
const app = express();
const port = process.env.PORT || 5000;
const jwtSecret = process.env.JWT_SECRET || 'smartpark_secret';

app.use(cors());
app.use(express.json());

const authenticateToken = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ message: 'Token required' });

  jwt.verify(token, jwtSecret, (err, user) => {
    if (err) return res.status(403).json({ message: 'Invalid token' });
    req.user = user;
    next();
  });
};

const verifyDatabaseConnection = async () => {
  try {
    await pool.query('SELECT 1');
    console.log('MySQL connection successful.');
  } catch (error) {
    console.error('MySQL connection failed:', error.message);
    throw error;
  }
};

app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'connected' });
  } catch (error) {
    res.status(500).json({ status: 'error', database: 'failed', message: error.message });
  }
});

const ensureAdminUser = async () => {
  const [rows] = await pool.query('SELECT COUNT(*) AS count FROM users');
  if (rows[0].count === 0) {
    const hash = await bcrypt.hash('admin123', 10);
    await pool.query('INSERT INTO users (username, passwordHash) VALUES (?, ?)', ['admin', hash]);
    console.log('Created default admin user: admin / admin123');
  }
};

app.post('/api/register', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ message: 'Username and password are required.' });
  }

  try {
    const [existing] = await pool.query('SELECT * FROM users WHERE username = ?', [username]);
    if (existing.length > 0) {
      return res.status(409).json({ message: 'Username already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    await pool.query('INSERT INTO users (username, passwordHash) VALUES (?, ?)', [username, passwordHash]);
    res.status(201).json({ message: 'User registered successfully.' });
  } catch (error) {
    res.status(500).json({ message: 'Could not register user.', error: error.message });
  }
});

app.post('/api/login', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ message: 'Username and password are required.' });
  }

  const [rows] = await pool.query('SELECT * FROM users WHERE username = ?', [username]);
  const user = rows[0];
  if (!user) {
    return res.status(401).json({ message: 'Invalid credentials.' });
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    return res.status(401).json({ message: 'Invalid credentials.' });
  }

  const token = jwt.sign({ id: user.id, username: user.username }, jwtSecret, { expiresIn: '4h' });
  res.json({ token, username: user.username });
});

app.post('/api/employees', authenticateToken, async (req, res) => {
  const {
    employeeNumber,
    firstName,
    lastName,
    position,
    address,
    telephone,
    gender,
    hiredDate,
    departmentCode,
  } = req.body;

  if (!employeeNumber || !firstName || !lastName || !position || !address || !telephone || !gender || !hiredDate || !departmentCode) {
    return res.status(400).json({ message: 'All employee fields are required.' });
  }

  try {
    await pool.query(
      'INSERT INTO employees (employeeNumber, firstName, lastName, position, address, telephone, gender, hiredDate, departmentCode) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [employeeNumber, firstName, lastName, position, address, telephone, gender, hiredDate, departmentCode]
    );
    res.status(201).json({ message: 'Employee created successfully.' });
  } catch (error) {
    res.status(500).json({ message: 'Could not create employee.', error: error.message });
  }
});

app.get('/api/employees', authenticateToken, async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT e.*, d.departmentName FROM employees e LEFT JOIN departments d ON e.departmentCode = d.departmentCode ORDER BY e.employeeNumber'
    );
    res.json(rows);
  } catch (error) {
    res.status(500).json({ message: 'Could not retrieve employees.', error: error.message });
  }
});

app.post('/api/departments', authenticateToken, async (req, res) => {
  const { departmentCode, departmentName, grossSalary, totalDeduction } = req.body;
  if (!departmentCode || !departmentName || grossSalary == null || totalDeduction == null) {
    return res.status(400).json({ message: 'All department fields are required.' });
  }

  try {
    await pool.query(
      'INSERT INTO departments (departmentCode, departmentName, grossSalary, totalDeduction) VALUES (?, ?, ?, ?)',
      [departmentCode, departmentName, grossSalary, totalDeduction]
    );
    res.status(201).json({ message: 'Department created successfully.' });
  } catch (error) {
    res.status(500).json({ message: 'Could not create department.', error: error.message });
  }
});

app.get('/api/departments', authenticateToken, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM departments ORDER BY departmentCode');
    res.json(rows);
  } catch (error) {
    res.status(500).json({ message: 'Could not retrieve departments.', error: error.message });
  }
});

app.post('/api/salaries', authenticateToken, async (req, res) => {
  const { employeeNumber, grossSalary, totalDeduction, netSalary, month } = req.body;
  if (!employeeNumber || grossSalary == null || totalDeduction == null || netSalary == null || !month) {
    return res.status(400).json({ message: 'All salary fields are required.' });
  }

  try {
    await pool.query(
      'INSERT INTO salaries (employeeNumber, grossSalary, totalDeduction, netSalary, month) VALUES (?, ?, ?, ?, ?)',
      [employeeNumber, grossSalary, totalDeduction, netSalary, month]
    );
    res.status(201).json({ message: 'Salary record created successfully.' });
  } catch (error) {
    res.status(500).json({ message: 'Could not create salary record.', error: error.message });
  }
});

app.get('/api/salaries', authenticateToken, async (req, res) => {
  const { month } = req.query;
  try {
    const query = `SELECT s.*, e.firstName, e.lastName, e.departmentCode FROM salaries s JOIN employees e ON s.employeeNumber = e.employeeNumber ${month ? 'WHERE s.month = ?' : ''} ORDER BY s.createdAt DESC`;
    const [rows] = month ? await pool.query(query, [month]) : await pool.query(query);
    res.json(rows);
  } catch (error) {
    res.status(500).json({ message: 'Could not retrieve salary records.', error: error.message });
  }
});

app.get('/api/salaries/:id', authenticateToken, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM salaries WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ message: 'Salary record not found.' });
    res.json(rows[0]);
  } catch (error) {
    res.status(500).json({ message: 'Could not retrieve salary record.', error: error.message });
  }
});

app.put('/api/salaries/:id', authenticateToken, async (req, res) => {
  const { grossSalary, totalDeduction, netSalary, month } = req.body;
  if (grossSalary == null || totalDeduction == null || netSalary == null || !month) {
    return res.status(400).json({ message: 'All salary fields are required for update.' });
  }

  try {
    const [result] = await pool.query(
      'UPDATE salaries SET grossSalary = ?, totalDeduction = ?, netSalary = ?, month = ? WHERE id = ?',
      [grossSalary, totalDeduction, netSalary, month, req.params.id]
    );
    if (result.affectedRows === 0) return res.status(404).json({ message: 'Salary record not found.' });
    res.json({ message: 'Salary record updated successfully.' });
  } catch (error) {
    res.status(500).json({ message: 'Could not update salary record.', error: error.message });
  }
});

app.delete('/api/salaries/:id', authenticateToken, async (req, res) => {
  try {
    const [result] = await pool.query('DELETE FROM salaries WHERE id = ?', [req.params.id]);
    if (result.affectedRows === 0) return res.status(404).json({ message: 'Salary record not found.' });
    res.json({ message: 'Salary record deleted successfully.' });
  } catch (error) {
    res.status(500).json({ message: 'Could not delete salary record.', error: error.message });
  }
});

app.get('/api/reports/monthly', authenticateToken, async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT s.month, e.firstName, e.lastName, d.departmentName, s.grossSalary, s.totalDeduction, s.netSalary
       FROM salaries s
       JOIN employees e ON s.employeeNumber = e.employeeNumber
       JOIN departments d ON e.departmentCode = d.departmentCode
       ORDER BY s.month DESC, e.lastName ASC`
    );
    res.json(rows);
  } catch (error) {
    res.status(500).json({ message: 'Could not build reports.', error: error.message });
  }
});

const startServer = async () => {
  try {
    await verifyDatabaseConnection();
    await ensureAdminUser();
    app.listen(port, () => {
      console.log(`Backend Project listening at http://localhost:${port}`);
    });
  } catch (error) {
    console.error('Startup failed:', error.message);
    process.exit(1);
  }
};

startServer();

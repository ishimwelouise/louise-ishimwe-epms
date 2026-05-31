CREATE DATABASE IF NOT EXISTS EPMS CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE EPMS;

CREATE TABLE IF NOT EXISTS departments (
  departmentCode VARCHAR(10) PRIMARY KEY,
  departmentName VARCHAR(100) NOT NULL,
  grossSalary INT NOT NULL,
  totalDeduction INT NOT NULL
);

CREATE TABLE IF NOT EXISTS employees (
  employeeNumber VARCHAR(20) PRIMARY KEY,
  firstName VARCHAR(80) NOT NULL,
  lastName VARCHAR(80) NOT NULL,
  position VARCHAR(100) NOT NULL,
  address VARCHAR(200) NOT NULL,
  telephone VARCHAR(40) NOT NULL,
  gender VARCHAR(20) NOT NULL,
  hiredDate DATE NOT NULL,
  departmentCode VARCHAR(10) NOT NULL,
  FOREIGN KEY (departmentCode) REFERENCES departments(departmentCode) ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS salaries (
  id INT AUTO_INCREMENT PRIMARY KEY,
  employeeNumber VARCHAR(20) NOT NULL,
  grossSalary INT NOT NULL,
  totalDeduction INT NOT NULL,
  netSalary INT NOT NULL,
  month VARCHAR(20) NOT NULL,
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (employeeNumber) REFERENCES employees(employeeNumber) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(80) NOT NULL UNIQUE,
  passwordHash VARCHAR(255) NOT NULL
);

INSERT IGNORE INTO departments (departmentCode, departmentName, grossSalary, totalDeduction) VALUES
('CW', 'Carwash', 300000, 20000),
('ST', 'Stock', 200000, 5000),
('MC', 'Mechanic', 450000, 40000),
('ADMS', 'Administration Staff', 600000, 70000);

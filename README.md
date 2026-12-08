# SmartStock – Smart Inventory Management System

## 1. Project Title
**SmartStock – Smart Inventory Management System**

## 2. Chosen Vertical
**Industries / Business Environment**

## 3. Problem Identified
Small shops and businesses often manage their inventory manually using registers or spreadsheets. This creates problems such as:
- Difficulty in tracking stock.
- Errors in product records.
- Difficulty in monitoring low-stock products.
- Lack of proper sales and purchase records.
- Difficulty in managing multiple shops and employees.

## 4. Target Audience
- Small shop owners
- Retail businesses
- Supermarket owners
- Shop managers
- Small and medium-sized businesses

## 5. Proposed Solution
SmartStock is a web-based inventory management system that helps shop owners manage products, stock, sales, and employees efficiently.

It provides a centralized platform to manage multiple shops, monitor inventory, and simplify daily business operations.

## 6. Approach and Logic

- Shop owners can register and manage their shops.
- Different shops can have separate product inventories.
- Shops of the same type under one owner can share a common checklist.
- Different shop types can have separate checklists.
- Managers can add and update product information.
- Product fields are controlled by the shop owner's selected checklist.
- Stock information is updated when products are added or sold.
- Low-stock products can be identified through stock-level monitoring.
- Role-based access controls what owners and managers can do.

## 7. Technology Stack

**Frontend:**
- React.js
- Tailwind CSS

**Backend:**
- Node.js
- Express.js

**Database:**
- MongoDB
- Mongoose

**Other Tools:**
- Git and GitHub
- REST APIs
- JWT Authentication

## 8. How It Works

1. The user registers or logs into SmartStock.
2. The shop owner creates and manages shops.
3. The owner configures product information fields.
4. Managers access their assigned shops.
5. Managers add and update product details.
6. The system stores product information in MongoDB.
7. Owners can monitor inventory and shop operations.

### Main Features
- User authentication
- Role-based access
- Multiple shop management
- Product management
- Custom product checklists
- Stock management
- Sales and billing management
- Inventory monitoring

## 9. Deployment Instructions (Running Locally)

### Prerequisites
- Node.js
- npm
- MongoDB
- Git

### Steps

1. Clone the repository:

   ```bash
   git clone https://github.com/shraddha-k4/SmartStock.git
   ```

2. Navigate to the project folder:

   ```bash
   cd SmartStock
   ```

3. Install backend dependencies:

   ```bash
   cd backend
   npm install
   ```

4. Configure environment variables in the backend `.env` file.

5. Start the backend:

   ```bash
   npm run dev
   ```

6. Open another terminal and navigate to the frontend folder:

   ```bash
   cd frontend
   npm install
   npm run dev
   ```

7. Open the local URL displayed by Vite in your browser.

## 10. Assumptions and Limitations

### Assumptions
- Users have an internet connection.
- Shop owners and managers have valid login credentials.
- Each shop has its own inventory.
- Product fields depend on the shop owner's configuration.

### Limitations
- The system requires a working database connection.
- Advanced analytics may be limited.
- Some features may require further development and testing.
- Payment gateway integration may not be available.

## 11. Live Application Link

**Live Application:** Add your deployed application URL here.

**GitHub Repository:** https://github.com/shraddha-k4/SmartStock

from app.config.database import db
from app.repositories.counter_repository import CounterRepository
from app.repositories.request_limit_repository import RequestLimitRepository
from app.repositories.user_repository import UserRepository
from app.services.auth.auth_service import AuthService
from app.services.employees.employee_service import EmployeeService

user_repository = UserRepository(db)
auth_service = AuthService(user_repository, RequestLimitRepository(db))
employee_service = EmployeeService(user_repository, CounterRepository(db))